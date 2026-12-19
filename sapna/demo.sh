#!/usr/bin/env bash
# Sapna demo controls. Run from anywhere; ngrok must already be running (ngrok http 8787).
#   ./sapna/demo.sh start [account]   update the Bolna agent with the tunnel URL, then run the backend
#                                     (account = name of .swiggy/token-<account>.json, e.g. ripunjay)
#   ./sapna/demo.sh status            Swiggy connection, mode, cart, order
#   ./sapna/demo.sh reset             fresh screens for the next caller (keeps the Swiggy cart)
#   ./sapna/demo.sh clear             empty the real Swiggy cart
#   ./sapna/demo.sh test | live       switch order mode (live places real cash-on-delivery orders)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "$HERE"
API=http://localhost:8787
case "${1:-status}" in
  start)
    [ -n "${2:-}" ] && export SWIGGY_ACCOUNT="$2"
    uv run backend/agent.py
    exec uv run backend/server.py ;;
  status)
    curl -s $API/api/state | python3 -c '
import json, sys
s = json.load(sys.stdin); c = s["cart"]
print("swiggy:", "connected" if s["swiggy"] else "NOT connected", "| mode:", s["mode"])
print("cart:", len(c["items"]), "items, to pay", c.get("to_pay"), "|", ", ".join(i["name"] + " x" + str(i["qty"]) for i in c["items"]))
print("order:", (s.get("order") or {}).get("status", "none"), "| call:", s["live"]["call"])' ;;
  reset) curl -s -X POST $API/admin/reset; echo ;;
  clear) curl -s -X POST $API/admin/clear; echo ;;
  test|live)
    if [ "$1" = live ]; then read -r -p "Live mode places REAL Swiggy orders. Type LIVE to confirm: " ok; [ "$ok" = LIVE ] || exit 1; fi
    curl -s -X POST "$API/admin/mode?m=$1"; echo ;;
  *) sed -n '2,9p' "$HERE/demo.sh"; exit 1 ;;
esac
