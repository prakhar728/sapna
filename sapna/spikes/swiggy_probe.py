# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["mcp>=1.10,<2", "httpx>=0.27"]
# ///
"""Spike 1: prove we can log in to Swiggy's official MCP server and read Instamart data.

READ-ONLY. Only the tools in ALLOWED_TOOLS can be called; anything that changes a cart
or places an order is refused in code.

  uv run spikes/swiggy_probe.py login     # opens browser: Swiggy phone + OTP
  uv run spikes/swiggy_probe.py probe     # read-only calls, with timings

Credentials live in .swiggy/ (chmod 600, git-ignored). Tokens are never printed.
"""

import asyncio
import base64
import hashlib
import http.server
import json
import os
import secrets
import stat
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path

import httpx

BASE = "https://mcp.swiggy.com"
IM_URL = f"{BASE}/im"
PORT = int(os.environ.get("SWIGGY_CALLBACK_PORT", "9876"))
REDIRECT_URI = os.environ.get("SWIGGY_REDIRECT_URI", f"http://localhost:{PORT}/callback")
STATE_DIR = Path(__file__).resolve().parent.parent / ".swiggy"
CLIENT_FILE = STATE_DIR / "client.json"
TOKEN_FILE = STATE_DIR / (f"token-{os.environ['SWIGGY_ACCOUNT']}.json" if os.environ.get("SWIGGY_ACCOUNT") else "token.json")

ALLOWED_TOOLS = {"get_addresses", "search_products", "your_go_to_items", "get_cart"}

# Hinglish vs English queries: tells us whether the backend must translate before searching.
SEARCH_QUERIES = ["Amul doodh", "amul milk", "pyaaz", "onion", "Aashirvaad atta"]


def _save_private(path: Path, data: dict) -> None:
    STATE_DIR.mkdir(exist_ok=True)
    path.write_text(json.dumps(data, indent=2))
    path.chmod(stat.S_IRUSR | stat.S_IWUSR)


# ---------------------------------------------------------------- login (OAuth 2.1 + PKCE)

def register_client() -> str:
    if CLIENT_FILE.exists():
        saved = json.loads(CLIENT_FILE.read_text())
        if saved.get("redirect_uri") == REDIRECT_URI:
            return saved["client_id"]
    r = httpx.post(
        f"{BASE}/auth/register",
        json={
            "client_name": "hackathon-voice-grocery-dev",
            "redirect_uris": [REDIRECT_URI],
            "grant_types": ["authorization_code", "refresh_token"],
            "response_types": ["code"],
            "token_endpoint_auth_method": "none",
            "scope": "mcp:tools",
        },
        timeout=20,
    )
    if r.status_code >= 300:
        sys.exit(f"Client registration failed: HTTP {r.status_code} {r.text[:400]}")
    client_id = r.json()["client_id"]
    _save_private(CLIENT_FILE, {"client_id": client_id, "redirect_uri": REDIRECT_URI})
    print(f"Registered OAuth client for {REDIRECT_URI}")
    return client_id


def login() -> None:
    client_id = register_client()
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    state = secrets.token_urlsafe(16)
    result: dict = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            result.update({k: v[0] for k, v in q.items()})
            ok = "code" in result and result.get("state") == state
            body = "Swiggy login done. You can close this tab." if ok else f"Login problem: {result}"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(body.encode())
            threading.Thread(target=self.server.shutdown, daemon=True).start()

        def log_message(self, *args):
            pass

    server = http.server.HTTPServer(("127.0.0.1", PORT), Handler)
    url = f"{BASE}/auth/authorize?" + urllib.parse.urlencode({
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": REDIRECT_URI,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "state": state,
        "scope": "mcp:tools",
    })
    print("Opening the Swiggy login page. Enter your phone number and the OTP there.")
    print(f"If no browser opens, visit:\n{url}\n")
    webbrowser.open(url)
    timer = threading.Timer(300, server.shutdown)
    timer.start()
    server.serve_forever()
    timer.cancel()

    if "code" not in result:
        sys.exit(f"No authorization code received (timed out or refused): {result or 'nothing'}")
    if result.get("state") != state:
        sys.exit("State mismatch, aborting.")

    r = httpx.post(
        f"{BASE}/auth/token",
        json={
            "grant_type": "authorization_code",
            "code": result["code"],
            "code_verifier": verifier,
            "redirect_uri": REDIRECT_URI,
            "client_id": client_id,
        },
        timeout=20,
    )
    if r.status_code >= 300:
        sys.exit(f"Token exchange failed: HTTP {r.status_code} {r.text[:400]}")
    tok = r.json()
    tok["obtained_at"] = int(time.time())
    _save_private(TOKEN_FILE, tok)
    days = tok.get("expires_in", 0) / 86400
    print(f"Logged in. Access token saved to {TOKEN_FILE} (valid ~{days:.1f} days, "
          f"refresh token: {'yes' if tok.get('refresh_token') else 'no'}).")


# ---------------------------------------------------------------- read-only probe

def _payload(res) -> dict:
    sc = getattr(res, "structuredContent", None)
    if sc:
        return sc
    for block in res.content or []:
        text = getattr(block, "text", None)
        if text:
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                return {"_text": text[:500]}
    return {}


def _data(p: dict) -> dict:
    return p.get("data", p) if isinstance(p, dict) else {}


async def probe() -> None:
    from mcp import ClientSession
    from mcp.client.streamable_http import streamablehttp_client

    if not TOKEN_FILE.exists():
        sys.exit("No token yet. Run: uv run spikes/swiggy_probe.py login")
    token = json.loads(TOKEN_FILE.read_text())["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    timings: list[tuple[str, float]] = []

    async with streamablehttp_client(IM_URL, headers=headers) as (read, write, _):
        async with ClientSession(read, write) as session:
            t0 = time.perf_counter()
            await session.initialize()
            timings.append(("initialize", time.perf_counter() - t0))

            tools = await session.list_tools()
            print(f"\n== Instamart tools available to this account ({len(tools.tools)})")
            for t in tools.tools:
                ann = getattr(t, "annotations", None)
                ro = getattr(ann, "readOnlyHint", None) if ann else None
                print(f"  - {t.name:28s} {'read-only' if ro else ('MUTATING' if ro is False else '')}")

            async def call(name: str, args: dict) -> dict:
                if name not in ALLOWED_TOOLS:
                    raise RuntimeError(f"Refusing non-read-only tool {name}")
                t = time.perf_counter()
                res = await session.call_tool(name, args)
                dt = time.perf_counter() - t
                timings.append((f"{name} {args.get('query', '')}".strip(), dt))
                if getattr(res, "isError", False):
                    print(f"  !! {name} returned an error: {_payload(res)}")
                return _data(_payload(res))

            addr = await call("get_addresses", {})
            addresses = addr.get("addresses", [])
            res = addr.get("resolution", {})
            print(f"\n== Saved addresses: {len(addresses)} (labels only, details withheld)")
            for a in addresses:
                print(f"  - {a.get('id')}  tag={a.get('addressTag') or a.get('addressCategory') or '-'}")
            address_id = res.get("defaultAddressId") or (addresses[0]["id"] if addresses else None)
            print(f"  default: {address_id}  (source={res.get('resolutionSource')})")
            if not address_id:
                sys.exit("No saved address on this Swiggy account: add one in the Swiggy app, then re-run.")

            print("\n== Searches (top 3 each)")
            for q in SEARCH_QUERIES:
                d = await call("search_products", {"query": q, "addressId": address_id})
                prods = d.get("products", [])
                print(f"  '{q}': {len(prods)} products")
                for p in prods[:3]:
                    v = (p.get("variations") or [{}])[0]
                    price = (v.get("price") or {}).get("offerPrice")
                    sla = v.get("sla") or {}
                    print(f"      {p.get('displayName')[:45]:45s} {v.get('quantityDescription', ''):>10s} "
                          f"Rs {price}  stock={v.get('isInStockAndAvailable')}  eta={sla.get('value', '')}{sla.get('unit', '')}")

            go = await call("your_go_to_items", {"addressId": address_id})
            gp = go.get("products", [])
            print(f"\n== Your go-to items: {len(gp)}")
            for p in gp[:6]:
                print(f"  - {p.get('displayName')}")

            cart = await call("get_cart", {})
            print(f"\n== Current cart (read only): {len(cart.get('items', []))} items, "
                  f"total {cart.get('cartTotalAmount')}")

    print("\n== Timings")
    for name, dt in timings:
        print(f"  {dt * 1000:7.0f} ms  {name}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "login":
        login()
    elif cmd == "probe":
        asyncio.run(probe())
    else:
        print(__doc__)
