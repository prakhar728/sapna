# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["mcp>=1.10,<2"]
# ///
"""Spike 1b: does a cart built through Swiggy's MCP show up in the Swiggy app?

  uv run spikes/swiggy_cart_sync.py add     # adds ONE Amul Gold Milk 1 L (only if the cart is empty)
  uv run spikes/swiggy_cart_sync.py clear   # empties the Instamart cart
Never calls checkout. Nothing is ordered.
"""
import asyncio, json, sys, time
from pathlib import Path
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

ROOT = Path(__file__).resolve().parent.parent
TOKEN = json.loads((ROOT / ".swiggy/token.json").read_text())["access_token"]

def data(res):
    sc = res.structuredContent or {}
    if not sc:
        for b in res.content or []:
            try:
                sc = json.loads(b.text); break
            except Exception:
                sc = {"_text": getattr(b, "text", "")[:300]}
    return sc.get("data", sc) if isinstance(sc, dict) else sc

async def main(cmd):
    async with streamablehttp_client("https://mcp.swiggy.com/im", headers={"Authorization": f"Bearer {TOKEN}"}) as (r, w, _):
        async with ClientSession(r, w) as s:
            await s.initialize()
            cart = data(await s.call_tool("get_cart", {}))
            print(f"cart before: {len(cart.get('items', []))} items, total {cart.get('cartTotalAmount')}")
            if cmd == "add":
                if cart.get("items"):
                    sys.exit("Cart is not empty; not touching it.")
                addr = data(await s.call_tool("get_addresses", {}))["resolution"]["defaultAddressId"]
                res = data(await s.call_tool("search_products", {"query": "Amul Gold Milk 1 Ltr", "addressId": addr}))
                pick = None
                for p in res["products"]:
                    for v in p["variations"]:
                        if "gold" in v["displayName"].lower() and v["quantityDescription"].strip().lower() in ("1 ltr", "1 l") and v["isInStockAndAvailable"]:
                            pick = v; break
                    if pick: break
                if not pick:
                    sys.exit("Could not find a single 1 L Amul Gold pack; nothing added.")
                print(f"adding: {pick['displayName']} {pick['quantityDescription']} Rs {pick['price']['offerPrice']}")
                t = time.perf_counter()
                upd = await s.call_tool("update_cart", {"items": [{"spinId": pick["spinId"], "skuId": pick["skuId"], "quantity": 1}], "selectedAddressId": addr})
                print(f"update_cart: {(time.perf_counter()-t)*1000:.0f} ms, error={getattr(upd, 'isError', False)}")
            elif cmd == "clear":
                t = time.perf_counter()
                res = await s.call_tool("clear_cart", {})
                print(f"clear_cart: {(time.perf_counter()-t)*1000:.0f} ms, error={getattr(res, 'isError', False)}")
            else:
                sys.exit(__doc__)
            cart = data(await s.call_tool("get_cart", {}))
            items = cart.get("items", [])
            print(f"cart after: {len(items)} items, total {cart.get('cartTotalAmount')}")
            for i in items:
                print(f"  - {i.get('itemName')} {i.get('itemVariant') or ''} x{i.get('quantity')}")
            bb = (cart.get("billBreakdown") or {}).get("toPay")
            if bb: print(f"  to pay: {bb.get('value')}")

asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else ""))
