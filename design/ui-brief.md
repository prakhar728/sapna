# Brief: redesign two screens for "Sapna" (paste this, then attach index.html and screen.html)

## What Sapna is
A Hinglish voice assistant that lets Indian parents order groceries from Swiggy Instamart by talking.
The parent taps one button on an iPhone, talks to "Sapna" (a Bolna voice agent), and Sapna builds a REAL
Swiggy cart, reads back the total, and places a cash-on-delivery order only after a clear "haan".
Audience today: hackathon judges at a Voice AI event. The theme: the agent copes with callers who
interrupt, change their mind, or try to break it.

## Your job
Redesign the LOOK, LAYOUT and MOTION of two existing single-file pages. Keep every piece of logic.
Return two complete files: `index.html` (iPhone app) and `screen.html` (projector view).

## Hard rules (the pages are wired and tested; breaking these breaks the demo)
1. Keep ALL JavaScript behaviour and every element id the script uses, or update the script
   consistently if you rename one. Same polling intervals (index 900 ms, screen 700 ms).
2. Keep the Bolna SDK exactly:
   `<script src="https://cdn.jsdelivr.net/gh/bolna-ai/web-call@v3.2.0/dist/bolna-web-call.min.js"></script>`
   `new BolnaWebCall({ sessionUrl: "/api/bolna-session?agent=...", transcript: "interim" })`,
   `call.start()` ONLY inside the button's click handler (iOS autoplay rule), `call.stop()`,
   events: `state-change`, `call-start`, `call-end`, `error`, `volume-level` (number 0–1 = Sapna's voice level),
   `transcript` → `call.getTranscript()` returns `[{id, role: "user"|"assistant", text, interrupted?, interim?}]`.
3. Keep the transcript mirror in index.html: POST `/api/transcript` with
   `{call: "active"|"ended", lines: [{role, text, interrupted, interim}]}` (debounced 250 ms).
4. Data comes only from `GET /api/state` (same origin). Shape:
   ```
   { mode: "test"|"live", swiggy: true|false,
     cart: { items: [{id, name, pack, qty, price, mrp, image}], to_pay, lines: [{label, value}], address },
     order: null | {status: "placed"|"test"|"failed", to_pay, message},
     tracking: null | {any string fields, e.g. status, eta},
     events: [{t (epoch s), text, kind: "add"|"remove"|"change"|"blocked"|"order"|"test"|"track"|"call"|"info"}],
     live: { call: "active"|"ended"|"connecting"|"idle", updated, lines: [{role, text, interrupted, interim}] },
     stats: { interruptions, corrections, blocked, added } }
   ```
5. Render all text with escaping (caller speech and LLM output are untrusted). No innerHTML of raw text.
6. Plain HTML/CSS/JS in one file each. No build step, no frameworks, no extra network calls except
   Google Fonts and the Bolna SDK. Product images come from Swiggy's CDN (`item.image`).
7. iPhone Safari first: safe-area insets, `viewport-fit=cover`, no 100vh traps, 44px+ touch targets,
   no hover-only UI, works one-handed, the main button always reachable at the bottom.
8. Light and dark (prefers-color-scheme), and `prefers-reduced-motion`. screen.html also honours `?theme=light|dark`.

## States to design (all of them)
iPhone (`index.html`):
- idle (no call yet), connecting, listening (caller talking; last line is user + interim),
  Sapna speaking (drive an animated element from `volume-level`), call ended, error (mint_failed etc.)
- "Swiggy reconnecting" (state.swiggy === false), Test mode vs Live orders badge
- cart: empty / items appearing (slide in + highlight) / quantity changed (highlight) / item removed (animate out)
- bill: line items + big "To pay" + "Deliver to … · Cash on delivery"
- order card: test ("Order ready, nothing sent"), placed ("Instamart order placed" + tracking), failed
- "What Sapna did" feed with kinds (blocked must stand out)
- full conversation, collapsible; interrupted lines marked
Projector (`screen.html`, 1440×900 and 1920×1080, no page scroll):
- 4 big counters (interruptions handled, corrections & removals, unsafe requests blocked, ₹ to pay) that pulse on change
- live conversation (large type, Hinglish + Devanagari), "interrupted" tag, interim lines dimmed, auto-scroll
- Swiggy cart with photos, MRP struck through, fees, To pay, order status
- timestamped action log; "blocked" and "order" entries stand out
- call status: waiting / on a call (live dot) / ended

## Feel
- For parents 55+: large readable type (body ≥17px on phone), high contrast, Hindi and English mixed naturally,
  warm and calm, never cluttered. One obvious action: "Talk to Sapna" / "Hang up".
- Premium and quiet: think Apple voice UI. Sapna's presence (orb/waveform) is the hero of the phone screen.
- Fonts: Geist (and Geist Mono for small numbers) via Google Fonts, or system fonts. Devanagari must render well.
- Palette: near-black/near-white, ONE warm accent (soft saffron/yellow, e.g. #F2E3A8 light / #3A3218 dark).
  No gradients-as-decoration, no emoji in the UI, no stock illustrations.
- Motion with purpose only: speaking/listening, cart changes, counters. Nothing loops when idle.

## Don't
- Don't add features, fake data, fake progress, or claims ("AI-powered", stars, testimonials).
- Don't change API paths, request shapes, or when `call.start()` runs.
- Don't add a second call button or any way to place an order from the UI. Ordering happens only by voice.
