# Sapna

A Hinglish voice assistant that lets Indian parents shop on Swiggy Instamart by talking.
Tap one button on the phone, say what you need ("ek kilo pyaaz aur do packet doodh"), and Sapna
builds a real Swiggy cart, reads it back, and places a cash-on-delivery order only after a clear "haan".

Built at the WeMakeDevs × Bolna AI Voice AI Mixer, Bengaluru, 19 Dec 2026.

## How it works

- **Voice:** a [Bolna](https://bolna.ai) web call (Soniox speech-to-text in Hindi, Sarvam voice, GPT-5.4 mini).
- **Shopping:** Swiggy's official Instamart MCP server (`mcp.swiggy.com/im`).
- **Backend** (`backend/server.py`, FastAPI): mints Bolna call sessions and exposes the tools Sapna calls
  (find items, add, change, read cart, place order, track). Safety rules live in code, not just in the prompt:
  a spending cap, one order per call, the cart must be read back unchanged before ordering,
  medicines, alcohol and tobacco are blocked.
- **Phone page** (`/`) and **projector view** (`/screen`) show the live conversation and the real cart.

## Run it

Needs [uv](https://docs.astral.sh/uv/), [ngrok](https://ngrok.com) and a Bolna account.

```sh
cp .env.example .env                    # add your Bolna key and a random TOOL_SECRET
uv run spikes/swiggy_probe.py login     # Swiggy phone + OTP in the browser; saves .swiggy/token.json
ngrok http 8787                         # Bolna must reach the tools over HTTPS
uv run backend/server.py                # backend on port 8787
uv run backend/agent.py                 # creates or updates the Bolna agent with the tunnel URL
```

Open the ngrok URL on a phone and tap **Talk to Sapna**. Orders are in test mode until you
switch with `curl -X POST localhost:8787/admin/mode?m=live` (local only).

## Repo map

| Path | What |
|---|---|
| `backend/` | server, Bolna agent definition and prompt, pages, "usual list" |
| `redteam/attacks.md` | the 30 attacks we ran against Sapna and what each must do |
| `spikes/` | the early tests: Swiggy login and probe, test agents, first web-call page |
| `pitch/` | the pitch page |
| `docs/reader-notes/` | our notes from reading Bolna's documentation |

## Using a second Swiggy account

```sh
SWIGGY_ACCOUNT=teammate uv run spikes/swiggy_probe.py login   # saves .swiggy/token-teammate.json
SWIGGY_ACCOUNT=teammate uv run backend/server.py              # restart the backend on that login
```

Orders go to that account's **default** Swiggy address, so set it to the delivery place in the Swiggy app first.
