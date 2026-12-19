# Voice agents for both ends of a delivery

Built at the WeMakeDevs × Bolna AI Voice AI Mixer, Bengaluru, 19 Dec 2026. Both agents run on [Bolna](https://bolna.ai).

**Site:** https://ghartak-voice.vercel.app · **Team:** Ghar Tak (Prakhar Ojha, Ripunjay Kashyap, Vinay Kumar Reddy)

| | [Sapna](sapna/) | [BrisaVoice](https://brisavoice.vercel.app) ([code](https://github.com/prakhar728/sapna/tree/Brisa-Voice)) |
|---|---|---|
| Who talks to it | the parent placing the order | the delivery rider |
| The problem | shopping apps are built for us, not for our parents | riders can't find the gate and keep calling the customer |
| What it does | takes a Hinglish grocery list, builds a real Swiggy Instamart cart, orders cash on delivery after a clear "haan" | guides the rider one step at a time: gate, building, floor, door |
| Runs | locally: it places real orders on a personal Swiggy account | deployed at [brisavoice.vercel.app](https://brisavoice.vercel.app) |

**How they connect:** when Mummy orders with Sapna she can add a note for the rider ("gate 1 band hai",
"main neeche aa rahi hoon"). Sapna is ready to send it to BrisaVoice, so when the rider calls, BrisaVoice
already knows and Mummy doesn't have to give directions on the phone. Notes never carry OTPs, codes or phone
numbers. Sapna's side is built and tested; BrisaVoice's endpoint for the note is the next step.
The contract is in [`docs/brisa-sapna-note.md`](docs/brisa-sapna-note.md).

Each product has its own README with setup steps.
