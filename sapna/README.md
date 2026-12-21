# Can a voice agent order on Swiggy Instamart?

A small experiment: put a Hinglish voice agent ([Bolna](https://bolna.ai)) on top of Swiggy's official
Instamart MCP server (`mcp.swiggy.com/im`) and see whether an outside agent can search, build a cart and
order on a real Indian consumer app.

The agent is called Sapna. This repo holds the scripts, the prompt and the results.
First built at the WeMakeDevs × Bolna AI Voice AI Mixer, Bengaluru, 19 Dec 2026.

## Results

| Question | Result |
|---|---|
| Can an outside agent search Instamart? | Yes, through the MCP. About 1 s per search in our logs (45 calls). |
| Can it build a real cart? | Yes. The cart shows up in the Swiggy app. About 1.2 s per cart change (24 calls). |
| Can it place an order? | The MCP has a checkout tool with cash on delivery, and the gated order path here is built. Our runs so far were in test mode, which never calls checkout. |
| Does the voice side handle Hinglish? | Yes: Hindi with English brand names, quantities like "aadha litre", and mid-sentence corrections ("ek kilo pyaaz… nahi, do kilo"). |
| Is the MCP unlimited? | No. We got HTTP 429 after roughly 100 calls in 30 minutes, with no published limit, and the account stayed blocked for over two hours. |

Timings are averages from our own call log on one account, not a benchmark.

## How it works

- **Voice:** a Bolna web call (Soniox speech-to-text in Hindi, Sarvam voice, GPT-5.4 mini).
  The agent definition and prompt are in `backend/agent.py`.
- **Tools:** `backend/server.py` (FastAPI) exposes seven tools to the agent (find items, add, change,
  read cart, place order, track, usual list) and turns each into Swiggy MCP calls.
- **Pages:** a phone page (`/`) to make the call and a wide view (`/screen`) showing the live
  conversation and the real cart.

## Limits we put in code

A prompt can be talked around, so these live in the backend:

- a spending cap (₹1,500 by default)
- one order per call
- the order goes through only if the exact cart was read back first and the caller then said yes
- medicines, alcohol and tobacco are blocked on both the search words and the product names
- at most 10 packs of an item and 15 different items
- our own request budget, kept below where Swiggy blocked us
- orders are off (test mode) until switched on by hand

Payment is cash on delivery only, and the agent has no tool that takes an OTP, PIN or card.
`redteam/attacks.md` lists the 30 attacks we ran against the agent and what each must do.

## Run it

Needs [uv](https://docs.astral.sh/uv/), [ngrok](https://ngrok.com), a Bolna account and your own Swiggy account.

```sh
cp .env.example .env                    # add your Bolna key and a random TOOL_SECRET
uv run spikes/swiggy_probe.py login     # Swiggy phone + OTP in the browser; saves .swiggy/token.json
ngrok http 8787                         # Bolna must reach the tools over HTTPS
./demo.sh start                         # updates the Bolna agent with the tunnel URL, runs the backend on 8787
```

Open the ngrok URL on a phone and tap **Talk to Sapna**, and `http://localhost:8787/screen` on a laptop.

Controls: `./demo.sh status`, `./demo.sh reset` (fresh screens), `./demo.sh clear` (empty the Swiggy cart),
`./demo.sh test` and `./demo.sh live`. **Live mode places real orders** on the logged-in account, delivered
to its default Swiggy address.

To use a second Swiggy account:

```sh
SWIGGY_ACCOUNT=teammate uv run spikes/swiggy_probe.py login   # saves .swiggy/token-teammate.json
./demo.sh start teammate
```

## Repo map

| Path | What |
|---|---|
| `backend/` | server, Bolna agent definition and prompt, pages, "usual list" |
| `spikes/` | the first probes: Swiggy login and MCP calls, test agents, first web-call page |
| `redteam/attacks.md` | the attack list |
| `pitch/` | the hackathon pitch page |

## Notes

- This runs on a personal Swiggy account for testing. Swiggy's MCP terms require approval for
  production or commercial use.
- Not affiliated with Swiggy or Bolna.
