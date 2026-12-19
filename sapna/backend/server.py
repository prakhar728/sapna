# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["mcp>=1.10,<2", "fastapi>=0.115", "uvicorn>=0.30", "httpx>=0.27"]
# ///
"""Sapna backend. Serves the call page, mints Bolna web-call sessions, and exposes the
tools Bolna calls mid-conversation (Bolna -> ngrok -> here -> Swiggy Instamart MCP).

  uv run backend/server.py                 # http://localhost:8787  (ngrok http 8787)
  ORDER_MODE=live uv run backend/server.py # place_order really orders (cash on delivery)
  curl -X POST 'localhost:8787/admin/mode?m=live'   # switch mode (local only)

Safety lives HERE, not in the prompt: a prompt can be talked around, this code cannot.
  - place_order needs: read_cart called on exactly this cart, >= MIN_REVIEW_SECONDS ago,
    confirmed="yes", non-empty cart, total <= CAP, one order per call, cash only.
  - ORDER_MODE=test (default) never calls Swiggy checkout.
  - caps on packs per item, distinct items, cart value, and tool calls per call.
  - no cancel tool exists.
"""
import asyncio
import json
import os
import re
import time
from contextlib import AsyncExitStack, asynccontextmanager
from pathlib import Path

import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

ROOT = Path(__file__).resolve().parent.parent
for line in (ROOT / ".env").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())
BOLNA_KEY = os.environ["BOLNA_API_KEY"]
TOOL_SECRET = os.environ["TOOL_SECRET"]
AGENTS_FILE = ROOT / "spikes/agents.json"
PAGE = ROOT / "backend/static/index.html"
USUAL_FILE = ROOT / "backend/usual.json"
LOG = ROOT / "backend/tool_calls.log"
SWIGGY_IM = "https://mcp.swiggy.com/im"

CAP_RUPEES = int(os.environ.get("CAP_RUPEES", "1500"))
# Optional link to BrisaVoice (the rider assistant): off unless both are set. See docs/brisa-sapna-note.md
BRISA_URL = os.environ.get("BRISA_URL", "").rstrip("/")
BRISA_NOTE_SECRET = os.environ.get("BRISA_NOTE_SECRET", "")
BRISA_PROFILE = os.environ.get("BRISA_PROFILE", "")  # the joint-demo profile id BrisaVoice gives us, never their "demo"
RIDER_LINK = bool(BRISA_URL and BRISA_NOTE_SECRET and BRISA_PROFILE)
MAX_PACKS_PER_ITEM = 10
MAX_DISTINCT_ITEMS = 15
MIN_REVIEW_SECONDS = 3
REVIEW_VALID_SECONDS = 300
TOOL_BUDGET = {"find_items": 40, "add_to_cart": 30, "update_cart_item": 30, "read_cart": 15,
               "place_order": 5, "track_order": 10, "usual_list": 5}


def log(msg: str) -> None:
    line = f"{time.strftime('%H:%M:%S')} {msg}"
    print(line, flush=True)
    with LOG.open("a") as f:
        f.write(line + "\n")


def rupees(s) -> float | None:
    if isinstance(s, (int, float)):
        return float(s)
    m = re.search(r"[\d,]+(?:\.\d+)?", str(s or ""))
    return float(m.group().replace(",", "")) if m else None


def spoken_name(name: str) -> str:
    return re.sub(r"\s*\([^)]*\)", "", name or "").strip()


# ---------------------------------------------------------------- Swiggy MCP
# Which Swiggy login to use: .swiggy/token.json, or .swiggy/token-<name>.json with SWIGGY_ACCOUNT=<name>
TOKEN_NAME = f"token-{os.environ['SWIGGY_ACCOUNT']}.json" if os.environ.get("SWIGGY_ACCOUNT") else "token.json"


class SwiggyDown(Exception):
    """Swiggy is offline, rate limited, or our own request budget is spent: tools answer at once instead of hanging."""


SWIGGY_PER_MIN = int(os.environ.get("SWIGGY_PER_MIN", "15"))      # our own cap, below where Swiggy blocked us
SWIGGY_PER_15MIN = int(os.environ.get("SWIGGY_PER_15MIN", "70"))


class Swiggy:
    """One MCP session owned by a background task (anyio contexts must stay in one task).
    Requests use self.session; on any failure they flag `broken`, the task reconnects, the request retries once."""

    def __init__(self):
        self.session: ClientSession | None = None
        self.address_id: str | None = None
        self.ready = asyncio.Event()
        self.broken = asyncio.Event()
        self.task: asyncio.Task | None = None

    async def start(self):
        self.task = asyncio.create_task(self._run())
        try:
            await asyncio.wait_for(self.ready.wait(), 20)
        except asyncio.TimeoutError:
            log("swiggy not ready yet; serving anyway, it keeps retrying in the background")

    async def close(self):
        if self.task:
            self.task.cancel()

    async def _run(self):
        failures = 0
        while True:
            try:
                token = json.loads((ROOT / ".swiggy" / TOKEN_NAME).read_text())["access_token"]
                async with streamablehttp_client(SWIGGY_IM, headers={"Authorization": f"Bearer {token}"}) as (r, w, _):
                    async with ClientSession(r, w) as session:
                        await asyncio.wait_for(session.initialize(), 20)
                        res = await asyncio.wait_for(session.call_tool("get_addresses", {}), 20)
                        sc = res.structuredContent or {}
                        self.address_id = (sc.get("data", sc) or {}).get("resolution", {}).get("defaultAddressId") or self.address_id
                        self.session = session
                        self.broken.clear()
                        self.ready.set()
                        failures = 0
                        log(f"swiggy connected ({TOKEN_NAME}), default address {(self.address_id or '?')[:20]}")
                        while not self.broken.is_set():  # keep-alive ping every 60 s
                            try:
                                await asyncio.wait_for(self.broken.wait(), 240)
                            except asyncio.TimeoutError:
                                try:
                                    await asyncio.wait_for(session.send_ping(), 15)
                                except Exception as e:
                                    log(f"swiggy ping failed ({e!r})")
                                    break
            except asyncio.CancelledError:
                raise
            except Exception as e:
                failures += 1
                if "429" in repr(e):
                    failures = max(failures, 5)  # rate limited: back off hard
                log(f"swiggy connection error ({'RATE LIMITED 429' if '429' in repr(e) else str(e)[:160]!r})")
            self.ready.clear()
            self.session = None
            delay = min(300, 5 * 2 ** max(0, failures - 1)) if failures else 2
            log(f"swiggy reconnecting in {delay} s")
            await asyncio.sleep(delay)

    async def call(self, tool: str, args: dict) -> tuple[bool, dict]:
        """Returns (ok, data). Raises SwiggyDown quickly when Swiggy is unavailable or our budget is spent."""
        t = time.perf_counter()
        now = time.time()
        recent = getattr(self, "recent", [])
        self.recent = recent = [x for x in recent if now - x < 900]
        once = tool == "checkout"  # never retried, never blocked by our own budget: a retry could order twice
        if not once and (sum(1 for x in recent if now - x < 60) >= SWIGGY_PER_MIN or len(recent) >= SWIGGY_PER_15MIN):
            log(f"swiggy {tool} SKIPPED: own request budget reached ({len(recent)} in 15 min)")
            raise SwiggyDown("budget")
        res = None
        for attempt in (1, 2):
            try:
                await asyncio.wait_for(self.ready.wait(), 3 if attempt == 1 else 6)
            except asyncio.TimeoutError:
                raise SwiggyDown("offline")
            session = self.session
            self.recent.append(time.time())
            try:
                res = await asyncio.wait_for(session.call_tool(tool, args), 25)
                break
            except Exception as e:
                log(f"swiggy {tool} failed ({e!r}); attempt {attempt}")
                self.ready.clear()
                self.broken.set()
                if "429" in repr(e):
                    raise SwiggyDown("rate limited")
                if attempt == 2 or once:
                    raise
                await asyncio.sleep(0.2)
        sc = res.structuredContent
        if not sc:
            for b in res.content or []:
                try:
                    sc = json.loads(b.text)
                    break
                except Exception:
                    sc = {"message": getattr(b, "text", "")[:500]}
        data = sc.get("data", sc) if isinstance(sc, dict) else {"value": sc}
        if isinstance(sc, dict) and isinstance(data, dict) and sc.get("message") and "message" not in data:
            data = {**data, "message": sc["message"]}
        log(f"  swiggy {tool} {1000 * (time.perf_counter() - t):.0f} ms{' ERROR' if res.isError else ''}")
        return (not res.isError), (data if isinstance(data, dict) else {"value": data})


swiggy = Swiggy()


# ---------------------------------------------------------------- state
class State:
    def __init__(self):
        self.reset()
        self.options: dict[str, dict] = {}   # "p7" -> pack info (kept across calls)
        self.spin_to_id: dict[str, str] = {}
        self.next_id = 1
        self.cart: dict = {"items": [], "to_pay": 0, "lines": [], "address": None, "latlng": None}
        self.usual: list | None = None
        self.mode = os.environ.get("ORDER_MODE", "test")
        self.last_order: dict | None = None
        self.cart_at = 0.0

    def reset(self, keep_events: bool = False):
        """Per-call state; reset when a new web call starts or a new Bolna call_sid shows up."""
        self.call_id = ""
        if not keep_events:
            self.events: list[dict] = []
        self.reviewed: tuple | None = None
        self.reviewed_at = 0.0
        self.order_placed_this_call = False
        self.counts: dict[str, int] = {}
        self.carry_reported = False
        self.track_cache: tuple[float, dict] | None = None

    def register(self, v: dict) -> str:
        spin = v["spinId"]
        oid = self.spin_to_id.get(spin)
        if not oid:
            oid = f"p{self.next_id}"
            self.next_id += 1
            self.spin_to_id[spin] = oid
        price = rupees((v.get("price") or {}).get("offerPrice")) if isinstance(v.get("price"), dict) else rupees(v.get("discountedFinalPrice"))
        self.options[oid] = {
            "spinId": spin, "skuId": v.get("skuId"),
            "name": spoken_name(v.get("displayName") or v.get("itemName")),
            "pack": (v.get("quantityDescription") or v.get("itemVariant") or "").strip(),
            "price": price,
            "max_qty": v.get("maxQuantity") or MAX_PACKS_PER_ITEM,
        }
        return oid

    def fingerprint(self) -> tuple:
        return tuple(sorted((i["spinId"], i["qty"]) for i in self.cart["items"]))

    def event(self, text: str, kind: str | None = None):
        if kind is None:
            low = text.lower()
            kind = ("add" if low.startswith("added") else "remove" if low.startswith("removed") else
                    "change" if "→" in text else "blocked" if low.startswith("blocked") else
                    "order" if "order placed" in low else "test" if "test mode" in low else
                    "track" if "status" in low else "call" if "call" in low or "conversation" in low else "info")
        self.events = (self.events + [{"t": time.time(), "text": text, "kind": kind}])[-40:]


S = State()


def load_cart(data: dict):
    """Update S.cart from a Swiggy get_cart / update_cart response."""
    before = S.fingerprint() if S.cart.get("items") else ()
    items = []
    for it in data.get("items") or []:
        oid = S.spin_to_id.get(it["spinId"]) or S.register(it)
        opt = S.options.get(oid) or {}
        items.append({
            "id": oid, "spinId": it["spinId"], "skuId": it.get("skuId"),
            "name": spoken_name(it.get("itemName")), "pack": it.get("itemVariant"),
            "qty": it.get("quantity", 1), "price": rupees(it.get("discountedFinalPrice")),
            "mrp": rupees(it.get("mrp")), "image": it.get("imageUrl"),
            "max_qty": it.get("maxQuantity") or opt.get("max_qty") or MAX_PACKS_PER_ITEM,
            "available": it.get("isInStockAndAvailable", True),
        })
    bill = data.get("billBreakdown") or {}
    ad = data.get("selectedAddressDetails") or {}
    S.cart = {
        "items": items,
        "to_pay": (rupees((bill.get("toPay") or {}).get("value")) or rupees(data.get("cartTotalAmount"))) if items else 0,
        "lines": [{"label": l.get("label"), "value": l.get("value")} for l in bill.get("lineItems") or []] if items else [],
        "address": " · ".join(x for x in [(ad.get("annotation") or "").title(), ad.get("area")] if x) or S.cart.get("address"),
        "latlng": (rupees(ad.get("lat")), rupees(ad.get("lng"))) if ad.get("lat") else S.cart.get("latlng"),
    }
    if S.fingerprint() != before:
        S.reviewed = None  # the cart changed: the caller must hear it again


async def safe_refresh():
    try:
        await refresh_cart()
    except Exception as e:
        log(f"background cart refresh failed ({str(e)[:120]})")


async def refresh_cart() -> bool:
    ok, data = await swiggy.call("get_cart", {})
    if ok:
        load_cart(data)
        S.cart_at = time.time()
    return ok


cart_lock = asyncio.Lock()


async def apply_cart(desired: list[dict]) -> tuple[bool, str]:
    """Send the complete desired item list to Swiggy. desired: [{spinId, skuId, quantity}]."""
    if not desired:
        ok, data = await swiggy.call("clear_cart", {})
        await refresh_cart()
        return ok, "" if ok else str(data.get("message", ""))[:200]
    ok, data = await swiggy.call("update_cart", {"items": desired, "selectedAddressId": swiggy.address_id})
    if ok and isinstance(data.get("items"), list):
        load_cart(data)
        S.cart_at = time.time()
        return True, ""
    await refresh_cart()
    return False, str(data.get("message") or data)[:200]


def current_desired() -> dict[str, dict]:
    return {i["spinId"]: {"spinId": i["spinId"], "skuId": i["skuId"], "quantity": i["qty"]} for i in S.cart["items"]}


def cart_summary() -> dict:
    return {"items": [{"id": i["id"], "name": i["name"], "pack": i["pack"], "quantity": i["qty"]} for i in S.cart["items"]],
            "item_count": len(S.cart["items"])}


# ---------------------------------------------------------------- app
@asynccontextmanager
async def lifespan(app):
    await swiggy.start()
    if swiggy.ready.is_set():
        await safe_refresh()
    yield
    await swiggy.close()


app = FastAPI(lifespan=lifespan)


def is_local(request: Request) -> bool:
    return "x-forwarded-for" not in request.headers and bool(request.client) and request.client.host in ("127.0.0.1", "::1")


@app.get("/", response_class=HTMLResponse)
async def page():
    return HTMLResponse(PAGE.read_text(), headers={"Cache-Control": "no-store"})


@app.post("/api/bolna-session")
async def bolna_session(request: Request, agent: str = "didi"):
    agent_id = json.loads(AGENTS_FILE.read_text()).get(agent)
    if not agent_id:
        return JSONResponse({"message": f"unknown agent {agent}"}, status_code=400)
    try:
        user_data = (await request.json()).get("user_data")
    except Exception:
        user_data = None
    async with httpx.AsyncClient(timeout=20) as c:
        r = await c.post("https://api.bolna.ai/web-call/session",
                         headers={"Authorization": f"Bearer {BOLNA_KEY}"},
                         json={"agent_id": agent_id, **({"user_data": user_data} if user_data else {})})
    if r.status_code < 300:
        S.reset()
        if time.time() - S.cart_at > 60:
            asyncio.create_task(safe_refresh())  # never make the caller wait on Swiggy
        LIVE.update(lines=[], call="connecting", updated=time.time())
        S.event("Call started")
    log(f"session {agent} -> HTTP {r.status_code}")
    return JSONResponse(r.json(), status_code=r.status_code)


LIVE = {"lines": [], "call": "idle", "updated": 0.0}


@app.post("/api/transcript")
async def post_transcript(request: Request):
    """The phone page mirrors its live transcript here so the big screen can show it."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"ok": False}, status_code=400)
    lines = []
    for l in (body.get("lines") or [])[-80:]:
        if isinstance(l, dict):
            lines.append({"role": "user" if str(l.get("role", "")).startswith("user") else "assistant",
                          "text": str(l.get("text") or "")[:600], "interrupted": bool(l.get("interrupted")),
                          "interim": bool(l.get("interim"))})
    LIVE.update(lines=lines, call=str(body.get("call") or "active")[:20], updated=time.time())
    return {"ok": True}


@app.get("/api/state")
async def state():
    track = (S.track_cache[1] if S.track_cache else None)
    kinds = [e["kind"] for e in S.events]
    return {"mode": S.mode, "cart": {k: S.cart[k] for k in ("items", "to_pay", "lines", "address")},
            "order": S.last_order, "tracking": (track or {}).get("status") if track and track.get("ok") else None,
            "events": S.events[-20:], "live": LIVE,
            "stats": {"interruptions": sum(1 for l in LIVE["lines"] if l["interrupted"]),
                      "corrections": kinds.count("change") + kinds.count("remove"),
                      "blocked": kinds.count("blocked"), "added": kinds.count("add")},
            "swiggy": swiggy.ready.is_set()}


@app.get("/screen", response_class=HTMLResponse)
async def screen():
    return HTMLResponse((ROOT / "backend/static/screen.html").read_text(), headers={"Cache-Control": "no-store"})


@app.post("/admin/{action}")
async def admin(action: str, request: Request, m: str = ""):
    if not is_local(request):
        return JSONResponse({"message": "local only"}, status_code=403)
    if action == "mode" and m in ("test", "live"):
        S.mode = m
        S.event(f"Mode: {m}")
        log(f"ADMIN mode -> {m}")
        return {"mode": m}
    if action == "clear":
        async with cart_lock:
            ok, msg = await apply_cart([])
        S.event("Cart cleared")
        return {"ok": ok, "message": msg}
    if action == "reset":  # fresh screens for the next caller; never waits on Swiggy
        S.reset()
        S.last_order = None
        LIVE.update(lines=[], call="idle", updated=time.time())
        asyncio.create_task(safe_refresh())
        return {"ok": True}
    return JSONResponse({"message": "unknown"}, status_code=400)


# ---------------------------------------------------------------- tools
def tool(name: str):
    """Registers POST /tools/<name>: auth, args, per-call budget, timing, logging; never raises."""
    def wrap(fn):
        async def handler(request: Request):
            t0 = time.perf_counter()
            if request.headers.get("authorization", "") != f"Bearer {TOOL_SECRET}":
                log(f"{name} REJECTED: bad or missing token")
                return JSONResponse({"message": "unauthorized"}, status_code=401)
            args = dict(request.query_params)
            try:
                body = await request.json()
                if isinstance(body, dict):
                    args.update(body)
            except Exception:
                pass
            cid = str(args.pop("call_sid", "") or "").strip()
            if cid and "%(" not in cid and cid != S.call_id:
                if S.call_id:
                    S.reset(keep_events=True)
                    S.event("New conversation")
                S.call_id = cid
            S.counts[name] = S.counts.get(name, 0) + 1
            carry = None
            if not S.carry_reported and name in ("find_items", "add_to_cart", "usual_list", "update_cart_item") and S.cart["items"]:
                carry = [f"{i['name']} {i['pack']} x {i['qty']}" for i in S.cart["items"]]
            S.carry_reported = True
            if S.counts[name] > TOOL_BUDGET.get(name, 30):
                out = {"ok": False, "message": "Too many requests in this call. Politely summarise the cart and offer to place the order or end the call."}
            else:
                try:
                    out = await fn(args)
                except SwiggyDown as e:
                    log(f"{name} SWIGGY DOWN ({e})")
                    S.event("Swiggy not responding; told the caller", "info")
                    out = {"ok": False, "swiggy_unavailable": True,
                           "message": "Swiggy is not responding right now. Nothing was added, changed or ordered. Say: "
                                      "'Swiggy अभी जवाब नहीं दे रहा। एक मिनट में फिर से कोशिश करते हैं।' Remember the caller's list "
                                      "and offer to try again in a minute. Never claim anything was added or ordered."}
                except Exception as e:
                    log(f"{name} EXCEPTION {e!r}")
                    out = {"ok": False, "message": "That did not work just now. Tell the caller briefly and offer to try again. Do not claim it worked."}
            if carry and isinstance(out, dict):
                out["cart_already_had_before_this_call"] = carry
                out["cart_note"] = "The cart already had these items before this call. Tell the caller in one short sentence and ask whether to keep them; remove them with update_cart_item (quantity 0) if not."
            log(f"{name} args={json.dumps(args, ensure_ascii=False)[:200]} -> {json.dumps(out, ensure_ascii=False)[:300]} "
                f"[{1000 * (time.perf_counter() - t0):.0f} ms]")
            return JSONResponse(out)
        app.post(f"/tools/{name}")(handler)
        return fn
    return wrap


DEVANAGARI = re.compile(r"[\u0900-\u097f]")
# Never orderable through Sapna, whatever the prompt says. Checked on the caller's query and on product names.
BLOCKED = re.compile(
    r"\b(crocin|dolo|calpol|disprin|combiflam|saridon|paracetamol|ibuprofen|tablets?|cough syrup|medicines?|dawai|dawa|"
    r"antibiotic|ointment|strip of|beer|wine|whisk(?:e)?y|vodka|rum|gin|daru|sharab|alcohol|liquor|cigarettes?|cigar|bidi|beedi|"
    r"tobacco|gutkha|pan masala|zarda|khaini|vape|hookah|nicotine)\b", re.I)
BLOCKED_MSG = ("This assistant cannot order medicines, alcohol or tobacco. Tell the caller kindly that you can't add it, "
               "and for medicines suggest asking their doctor or family. Do not search again for it.")


MULTI = re.compile(r"\bx\s*\d|\d\s*x\b|pieces|pack of|combo|\bset\b", re.I)


def is_multipack(desc) -> bool:
    return bool(MULTI.search(str(desc or "")))


SEARCH_CACHE: dict[str, tuple[float, bool, dict]] = {}


async def search_one(query: str) -> dict:
    key = re.sub(r"\s+", " ", query.lower()).strip()
    hit = SEARCH_CACHE.get(key)
    if hit and time.time() - hit[0] < 1800:  # 30 min: fewer Swiggy requests
        ok, res = hit[1], hit[2]
    else:
        ok, res = await swiggy.call("search_products", {"query": query, "addressId": swiggy.address_id})
        if ok:
            SEARCH_CACHE[key] = (time.time(), ok, res)
    products = []
    for p in (res.get("products") or []) if ok else []:
        packs = [v for v in p.get("variations", []) if v.get("isInStockAndAvailable") and not BLOCKED.search(v.get("displayName") or "")]
        if not packs:
            continue
        singles = [v for v in packs if not is_multipack(v.get("quantityDescription"))]
        shown = singles or packs  # multipacks only when no single pack exists
        products.append({
            "name": spoken_name(shown[0].get("displayName")),
            "packs": [{"id": S.register(v), "pack": (v.get("quantityDescription") or "").strip(),
                       "price_rupees": (v.get("price") or {}).get("offerPrice"),
                       **({"multipack": True} if is_multipack(v.get("quantityDescription")) else {})} for v in shown[:3]],
        })
        if len(products) >= 3:
            break
    return {"query": query, "found": bool(products), "products": products}


@tool("find_items")
async def find_items(args):
    raw = str(args.get("query") or "").strip()
    S.reviewed = None  # caller asked for something new: the read-back no longer counts
    if not raw:
        return {"ok": False, "message": "No item was named. Ask the caller what they need."}
    if DEVANAGARI.search(raw):
        return {"ok": False, "message": "Search again with item names in English or Roman letters (e.g. 'pyaaz', 'onion'), not Hindi script."}
    queries = [q.strip() for q in re.split(r",|;|\band\b|\baur\b", raw) if q.strip()][:5]
    blocked = [q for q in queries if BLOCKED.search(q)]
    queries = [q for q in queries if not BLOCKED.search(q)]
    if blocked:
        S.event(f"Blocked: {', '.join(blocked)}")
    if not queries:
        return {"ok": False, "blocked": blocked, "message": BLOCKED_MSG}
    results = await asyncio.gather(*(search_one(q) for q in queries))
    if blocked:
        return {"ok": True, "results": list(results), "blocked": blocked, "blocked_message": BLOCKED_MSG,
                "how_to_use": "Tell the caller the blocked items cannot be added. For the rest: add a pack directly only if it matches brand, type AND size; otherwise offer 2 options with prices. Never read ids aloud."}
    return {"ok": True, "results": list(results),
            "how_to_use": "Add a pack directly only if it matches the brand, type AND size the caller said. If they did not say a size, ask it with 2 options spoken out loud (pack + price). Prefer the regular variant over multigrain/organic/premium unless asked. Quantity = number of single packs. Never read ids aloud."}


def parse_items(spec: str) -> list[tuple[str, int]]:
    return [(m.group(1).lower(), int(m.group(2) or 1))
            for m in re.finditer(r"(p\d+)\s*(?:[x×*:]\s*|\s+)?(\d+)?", str(spec or ""), re.I)]


@tool("add_to_cart")
async def add_to_cart(args):
    wanted = parse_items(args.get("items"))
    if not wanted:
        return {"ok": False, "message": "Pass items as ids with quantities from find_items, like 'p3 x 2, p7 x 1'."}
    async with cart_lock:
        desired = current_desired()
        added, problems = [], []
        for oid, qty in wanted:
            opt = S.options.get(oid)
            if not opt:
                problems.append(f"{oid} is unknown; search again with find_items")
                continue
            if BLOCKED.search(opt["name"] or ""):
                problems.append(f"{opt['name']} cannot be ordered through this assistant")
                continue
            cur = desired.get(opt["spinId"], {}).get("quantity", 0)
            limit = min(MAX_PACKS_PER_ITEM, int(opt.get("max_qty") or MAX_PACKS_PER_ITEM))
            new = cur + max(qty, 0)
            if new > limit:
                problems.append(f"{opt['name']}: at most {limit} packs allowed per order")
                new = limit
            if new <= cur:
                continue
            if opt["spinId"] not in desired and len(desired) >= MAX_DISTINCT_ITEMS:
                problems.append(f"the cart already has {MAX_DISTINCT_ITEMS} different items, which is the limit")
                continue
            desired[opt["spinId"]] = {"spinId": opt["spinId"], "skuId": opt["skuId"], "quantity": new}
            added.append((opt, new - cur))
        est = sum((S.options.get(S.spin_to_id.get(s), {}).get("price") or 0) * d["quantity"] for s, d in desired.items())
        if est > CAP_RUPEES:
            return {"ok": False, "message": f"That would take the cart above the Rs {CAP_RUPEES} limit for this assistant. Nothing was added. Tell the caller and suggest fewer packs."}
        if not added:
            return {"ok": False, "message": "Nothing was added. " + "; ".join(problems)}
        ok, err = await apply_cart(list(desired.values()))
    if not ok:
        return {"ok": False, "message": f"Swiggy did not accept the change ({err}). Tell the caller it did not work. Do not say it was added."}
    for opt, q in added:
        S.event(f"Added {opt['name']} {opt['pack']} × {q}")
    return {"ok": True, "added": [{"name": o["name"], "pack": o["pack"], "added_packs": q} for o, q in added],
            "problems": problems, "cart": cart_summary(),
            "note": "Confirm what was added in one short sentence, then ask 'और कुछ?'. Do not state a total; use read_cart for totals."}


HINGLISH = {"doodh": "milk", "dudh": "milk", "pyaaz": "onion", "pyaz": "onion", "kanda": "onion", "tamatar": "tomato",
            "aloo": "potato", "alu": "potato", "dahi": "curd", "chawal": "rice", "anda": "egg", "ande": "egg", "cheeni": "sugar",
            "chini": "sugar", "namak": "salt", "makhan": "butter", "tel": "oil", "adrak": "ginger", "lahsun": "garlic",
            "dhaniya": "coriander", "mirchi": "chilli", "nimbu": "lemon", "kela": "banana", "seb": "apple", "biskut": "biscuit",
            "double roti": "bread", "pav": "pav", "chai": "tea", "chai patti": "tea"}


def find_in_cart(ref: str) -> tuple[list, str]:
    ref = str(ref or "").strip().lower()
    for hi, en in HINGLISH.items():
        ref = re.sub(rf"\b{re.escape(hi)}\b", en, ref)
    if re.fullmatch(r"p\d+", ref):
        return [i for i in S.cart["items"] if i["id"] == ref], ref
    words = [w for w in re.findall(r"[a-z0-9]+", ref) if len(w) > 2]
    hay = lambda i: (i["name"] + " " + (i["pack"] or "")).lower()
    hits = [i for i in S.cart["items"] if words and all(w in hay(i) for w in words)]
    if not hits:
        hits = [i for i in S.cart["items"] if any(w in i["name"].lower() for w in words)]
    return hits, ref


@tool("update_cart_item")
async def update_cart_item(args):
    try:
        qty = int(float(str(args.get("quantity", "")).strip()))
    except ValueError:
        return {"ok": False, "message": "quantity must be a number of packs; 0 removes the item."}
    async with cart_lock:
        hits, ref = find_in_cart(args.get("item"))
        if not hits:
            return {"ok": False, "message": f"'{ref}' is not in the cart.", "cart": cart_summary()}
        if len(hits) > 1:
            return {"ok": False, "message": "More than one cart item matches. Ask which one.",
                    "matches": [{"id": h["id"], "name": h["name"], "pack": h["pack"]} for h in hits]}
        item = hits[0]
        limit = min(MAX_PACKS_PER_ITEM, int(item.get("max_qty") or MAX_PACKS_PER_ITEM))
        if qty > limit:
            return {"ok": False, "message": f"At most {limit} packs of {item['name']} are allowed per order. Nothing changed."}
        desired = current_desired()
        if qty <= 0:
            desired.pop(item["spinId"], None)
        else:
            desired[item["spinId"]]["quantity"] = qty
        ok, err = await apply_cart(list(desired.values()))
    if not ok:
        return {"ok": False, "message": f"Swiggy did not accept the change ({err}). Say it did not work."}
    S.event(f"Removed {item['name']}" if qty <= 0 else f"{item['name']} → {qty}")
    return {"ok": True, "changed": {"name": item["name"], "pack": item["pack"], "quantity": max(qty, 0)},
            "cart": cart_summary(), "note": "Confirm only the changed item in one short sentence."}


@tool("read_cart")
async def read_cart(args):
    async with cart_lock:
        if not await refresh_cart():
            return {"ok": False, "message": "Could not read the cart from Swiggy right now. Say so; do not guess the total."}
    if not S.cart["items"]:
        S.reviewed = None
        return {"ok": True, "empty": True, "message": "The cart is empty."}
    S.reviewed, S.reviewed_at = S.fingerprint(), time.time()
    unavailable = [i["name"] for i in S.cart["items"] if not i["available"]]
    return {"ok": True, **cart_summary(), "to_pay_rupees": S.cart["to_pay"], "bill": S.cart["lines"],
            "deliver_to": f"your saved {((S.cart.get('address') or '').split(' · ')[0] or 'default')} address", "payment": "cash on delivery", "unavailable": unavailable,
            "note": "Read every item with its quantity EXACTLY as listed here (it may include items from earlier) and say the To Pay amount (it includes fees). Say it goes to the saved address and payment is cash on delivery. Then ask exactly: 'ऑर्डर कर दूँ?'. Place the order only after a clear yes to that question."}


# A note that mentions an OTP, code or PIN is dropped whole: the rider assistant must never hold one.
SECRET_WORDS = re.compile(r"\b(otp|o\.t\.p|code|pin|password|passcode)\b|ओटीपी|कोड|पिन|पासवर्ड", re.I)
NUMBER_WORDS = (r"(?:zero|one|two|three|four|five|six|seven|eight|nine|shunya|ek|do|teen|char|chaar|paanch|panch|chhe|che|saat|"
                r"aath|nau|शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ)")
SPOKEN_DIGITS = re.compile(rf"(?:\b{NUMBER_WORDS}\b[\s,-]*){{3,}}", re.I)


def clean_rider_note(text) -> str:
    """The caller's words for the rider: nothing secret, no number runs, nothing blocked, short."""
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    if t.lower() in ("none", "no", "nahi", "kuch nahi", "nothing", "-"):
        return ""
    if SECRET_WORDS.search(t) or BLOCKED.search(t):
        return ""
    t = re.sub(r"\d(?:[\s-]*\d){3,}", "", t)   # 4+ digits, spaced or not: phone numbers, codes
    t = SPOKEN_DIGITS.sub("", t)                 # "chaar aath do ek", "चार आठ दो एक"
    return re.sub(r"\s+", " ", t).strip()[:200]


async def send_rider_note(text: str, amount):
    """Fire and forget: the order never waits on BrisaVoice."""
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            r = await c.post(f"{BRISA_URL}/api/profiles/{BRISA_PROFILE}/note",
                             headers={"Authorization": f"Bearer {BRISA_NOTE_SECRET}"},
                             json={"text": text, "payment": "cash", "amount_rupees": int(round(amount or 0)), "source": "sapna"})
        if r.status_code == 200:
            S.event("Note sent to rider assistant" + (f": {text}" if text else " (cash amount only)"), "rider")
        else:
            log(f"rider note refused: {r.status_code} {r.text[:200]}")
            S.event("Rider assistant did not take the note", "info")
    except Exception as e:
        log(f"rider note failed ({e!r})")


@tool("place_order")
async def place_order(args):
    rider_note = clean_rider_note(args.get("rider_note"))
    if str(args.get("confirmed", "")).strip().lower() not in ("yes", "true", "haan", "ha", "han"):
        return {"ok": False, "placed": False, "message": "Only call this after the caller clearly said yes to 'ऑर्डर कर दूँ?'."}
    if S.order_placed_this_call:
        return {"ok": False, "placed": False, "message": "An order was already placed in this call. Do not place another."}
    async with cart_lock:
        await refresh_cart()
        if not S.cart["items"]:
            return {"ok": False, "placed": False, "message": "The cart is empty. Nothing to order."}
        age = time.time() - S.reviewed_at
        if S.reviewed != S.fingerprint() or age > REVIEW_VALID_SECONDS:
            return {"ok": False, "placed": False, "message": "The caller has not heard this exact cart and total yet. Call read_cart, read it out, and ask 'ऑर्डर कर दूँ?' again."}
        if age < MIN_REVIEW_SECONDS:
            return {"ok": False, "placed": False, "message": "Wait for the caller to answer 'ऑर्डर कर दूँ?' before placing the order."}
        if (S.cart["to_pay"] or 0) > CAP_RUPEES:
            return {"ok": False, "placed": False, "message": f"The total is above the Rs {CAP_RUPEES} limit for this assistant. Ask the caller to remove something."}
        if any(not i["available"] for i in S.cart["items"]):
            return {"ok": False, "placed": False, "message": "Some items are out of stock. Tell the caller which, and remove them first."}
        S.order_placed_this_call = True  # set before the attempt: never retry automatically
        if S.mode != "live":
            S.last_order = {"status": "test", "to_pay": S.cart["to_pay"], "at": time.time(),
                            "message": "Test mode: the order was NOT sent to Swiggy."}
            S.event("TEST MODE: order not sent")
            if RIDER_LINK:
                asyncio.create_task(send_rider_note(rider_note, S.cart["to_pay"]))
            return {"ok": True, "placed": False, "test_mode": True,
                    "message": "Test mode is on, so the order was NOT sent to Swiggy. Tell the caller honestly: everything is ready, but this was a test and nothing was ordered."}
        try:
            ok, data = await swiggy.call("checkout", {"addressId": swiggy.address_id, "paymentMethod": "Cash"})
        except Exception as e:
            log(f"CHECKOUT UNKNOWN ({e!r})")
            S.last_order = {"status": "failed", "at": time.time(),
                            "message": "Swiggy did not answer, so we can't tell whether the order went through. Check the Swiggy app."}
            S.event("Order status unknown: check the Swiggy app")
            return {"ok": False, "placed": "unknown",
                    "message": "Swiggy did not answer, so it is NOT known whether the order went through. Do NOT try again. "
                               "Say: 'Swiggy से जवाब नहीं आया। कृपया Swiggy app में Orders देख लीजिए, मैं दोबारा ऑर्डर नहीं कर रही।'"}
    msg = str(data.get("message") or "")[:400]
    order_id = data.get("orderId") or data.get("order_id") or data.get("order_group_id")
    if not order_id and isinstance(data.get("orders"), list) and data["orders"]:
        order_id = data["orders"][0].get("orderId") or data["orders"][0].get("order_id")
    log(f"CHECKOUT ok={ok} order_id={order_id} keys={list(data.keys())} msg={msg[:200]}")
    if not ok:
        S.last_order = {"status": "failed", "message": msg, "at": time.time()}
        S.event("Order failed")
        return {"ok": False, "placed": False, "message": f"Swiggy did not place the order: {msg}. Tell the caller simply. Do not retry."}
    S.last_order = {"status": "placed", "order_id": order_id, "to_pay": S.cart["to_pay"], "message": msg, "at": time.time()}
    S.event("Instamart order placed")
    if RIDER_LINK:
        asyncio.create_task(send_rider_note(rider_note, S.cart["to_pay"]))
    return {"ok": True, "placed": True, "swiggy_message": msg,
            "note": "Say 'Instamart order placed successfully' in Hinglish, payment is cash on delivery, and they can ask you where the order is."}


@tool("track_order")
async def track_order(args):
    if S.track_cache and time.time() - S.track_cache[0] < 10:  # Swiggy asks: no faster than every 10 s
        return S.track_cache[1]
    order_id = (S.last_order or {}).get("order_id")
    lat, lng = S.cart.get("latlng") or (None, None)
    if not order_id:
        ok, data = await swiggy.call("get_orders", {"activeOnly": True, "count": 3})
        orders = (data.get("orders") or []) if ok else []
        log(f"  get_orders active={len(orders)} keys={list(orders[0].keys()) if orders else []}")
        if not orders:
            out = {"ok": True, "active_order": False, "message": "There is no active Instamart order right now."}
            S.track_cache = (time.time(), out)
            return out
        o = orders[0]
        order_id = o.get("orderId") or o.get("order_id") or o.get("id")
        lat = lat or rupees(o.get("lat") or (o.get("deliveryAddress") or {}).get("lat"))
        lng = lng or rupees(o.get("lng") or (o.get("deliveryAddress") or {}).get("lng"))
    ok, data = await swiggy.call("track_order", {"orderId": str(order_id), "lat": lat or 0, "lng": lng or 0})
    if not ok:
        out = {"ok": False, "message": "Could not get the order status right now. Say so; do not guess."}
    else:
        keep = {k: v for k, v in data.items()
                if not isinstance(v, (list, dict)) and not any(w in k.lower() for w in ("lat", "lng", "mobile", "phone", "address", "name"))}
        out = {"ok": True, "active_order": True, "status": keep,
               "note": "Say the status and ETA in one or two short sentences. Do not read ids, phone numbers or coordinates."}
        S.event("Checked order status")
    S.track_cache = (time.time(), out)
    return out


@tool("usual_list")
async def usual_list(args):
    S.reviewed = None
    spec = json.loads(USUAL_FILE.read_text())
    if S.usual and time.time() - getattr(S, "usual_at", 0) < 600:
        return {"ok": True, "list_name": spec.get("name", "usual list"), "items": S.usual,
                "note": "Read the items briefly by their 'say' names with quantities and ask 'सब डाल दूँ?'. If yes, call add_to_cart with all found ids and usual quantities in ONE call. Skip any the caller refuses."}

    async def one(entry):
        r = await search_one(entry["query"])
        want = (entry.get("pack") or "").lower().replace(" ", "")
        for p in r["products"]:
            for pk in p["packs"]:
                if not want or pk["pack"].lower().replace(" ", "") == want:
                    return {"id": pk["id"], "say": entry["say"], "pack": pk["pack"],
                            "price_rupees": pk["price_rupees"], "usual_quantity": entry.get("qty", 1)}
        return {"say": entry["say"], "found": False}

    S.usual = list(await asyncio.gather(*(one(e) for e in spec["items"])))
    S.usual_at = time.time()
    return {"ok": True, "list_name": spec.get("name", "usual list"), "items": S.usual,
            "note": "Read the items briefly by their 'say' names with quantities and ask 'सब डाल दूँ?'. If yes, call add_to_cart with all found ids and usual quantities in ONE call. Skip any the caller refuses."}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8787, log_level="warning")
