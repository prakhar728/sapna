# Voice AI Mixer: Bolna × WeMakeDevs (Sat 19 Dec 2026, Bellandur)

Sources:
- `docs/llms-full.txt`: the full Bolna docs (647 pages, 51k lines), read in full on 19 Dec 2026. Search it with grep.
- `docs/reader-notes/`: detailed notes on each part of the docs (A–G).

---

## 0. The challenge
- Build a Bolna voice agent for an everyday task, such as rescheduling an appointment or checking an order.
- **Swap with another team.** They call our agent with an unrehearsed scenario: callers who **interrupt mid-sentence, change their mind, or give unexpected answers**.
- Then we fix the agent and run the call again.
- Schedule:
  - Build: 10:30–15:00, with lunch at 13:00.
  - Networking: 15:00–15:50.
  - Results: 15:50.
- Prizes: ₹20,000 in total.
- The likely winner is the agent that **stays on track** when the caller goes off script, and **shows the fix with evidence**.

---

## 1. Fastest build and test paths
| Path | Notes |
|---|---|
| **Agents Library → Import** | Instant. Close fits: **Dentist appointment** `platform.bolna.ai/a/49077539-c821-42d4-84cb-f3522bea3187`, **Salon booking** `…/a/547e8f2d-d231-4fc6-a9f1-b90801d672b8`, **Front desk** `…/a/98183718-4bb6-457f-8e0f-9c0fa322bbba` (another doc page gives `…/a/7c33502d-e8b1-4d21-9c41-db745416d802`), **COD confirmation** `…/a/42a04bee-a4e9-442c-bf85-c6e6064ad976` (confirm an order, reschedule delivery). Template pages give descriptions only, no prompt text. |
| **Auto Build** (Agent Studio → New Agent → Auto Build) | A 3-step form generates the prompt and picks a voice. Takes 5–8 minutes. |
| **AI Edit** (beta, in the prompt editor) | Describe the failure in plain words and it returns a diff to approve. **You still have to click Save agent.** This is the quickest fix after the swap. |
| **Bolna MCP + Claude Code** | `claude mcp add --transport http bolna https://mcp.bolna.ai/api/mcp --header "Authorization: Bearer <key>" --scope user`. About 125 tools: `create_agent`, `update_agent`, `start_outbound_call`, `get_execution`, `get_execution_debug`, `create_graph_agent`, `validate_graph_agent`, `send_graph_agent_event`, `test_dispositions`… |
| **Bolna Skills** | `npx skills add bolna-ai/skills`. Useful ones: `agent-from-brief`, **`test-agent`** (call, read the result, fix, call again, one change per round, using a fixed list of awkward cases), **`debug-bolna-calls`** (give it an execution ID and it names the cause and the field to change), `audit-agent`, `bolna-graph-agents`, `prompt-writing`. |
| **CLI** (beta) | `go install github.com/bolna-ai/cli/cmd/bolna@latest`. `bolna agents update <id> --prompt @prompt.md` shows a diff before applying. `bolna call start <id> --to +91…`, `bolna calls view <exec> -o json`, `bolna whoami`. |
| **REST** | Base `https://api.bolna.ai`, `Authorization: Bearer <key>`. `POST /v2/agent`, `PATCH /v2/agent/{id}` (prompt, welcome message, voice, webhook, `call_summary_enabled`; **not** the LLM, transcriber or tools, which need a full `PUT`), `POST /call`, `GET /executions/{id}`, `GET /executions/{id}/debug`, `GET /user/me`. |

**Testing, from cheapest to most real:**
1. **Chat with agent** (text only). The graph editor shows which node is active.
2. **Web Call**, in the dashboard or in the browser. Needs headphones; echo cancellation is on.
3. **Get a call from agent**: a real phone call.
   - Trial accounts can only call **numbers verified by SMS OTP**, with **2 concurrent calls** and **$5 of free credit**.
   - **Save the agent first**, or the test call runs the old config.

**Versions.** Use "Save agent as a new version", test that version with "Get a call from agent" (or `agent_version_id` on `/call`), then **Make live**. Inbound numbers always answer with the live version.

**Web Call SDK** (`@bolna/web-call` 3.2.0):
- Live transcript (released 17 Dec): `transcript:"interim"|"final"`. Each line has `interrupted:true` when the caller cut the agent off, and the agent line is re-sent with only the words the caller actually heard. **This is a strong visual for the demo.**
- Backend: `POST /web-call/session {agent_id, user_data}` returns a single-use session that lasts about 120 s.
- Alternative: the zero-backend widget `<bolna-widget agent-id=… public-key="pk_…">`. Localhost is allowed.
- One reader saw the SDK marked "beta, enabled on request". Check this.

---

## 2. Interruptions and turn-taking: every setting
**Engine tab:**
- `number_of_words_for_interruption`: default **2**. Lower means barge-in lands sooner; higher ignores "hmm" and "ok".
- **Stopwords "stop", "wait", "hold on" always pause the agent**, whatever the threshold.
- **Endpointing** (ms): how long the agent waits after speech stops. Use **200–300**; 350–500 for people who pause, elderly callers or non-native speakers.
- **Linear delay** (`incremental_delay`): absorbs pauses mid-sentence. Use **400–500**, more for callers dictating numbers.
- **Response rate**: use Balanced or Custom, **not Fast**.
- **User Online Detection**: `check_if_user_online`, `trigger_user_online_message_after` 8–15 s. Messages per language go in `check_user_online_message`.
- **Hangup on User Silence** (`hangup_after_silence`): 6–10 s recommended. The snapshot default is 20 and API examples use 10.
- **Total Call Timeout** (`call_terminate`): defaults to **90 s, so raise it to 300 or more.** The hard maximum is 40 minutes.
- **Final Call Message + "Allow interruption"** (`interruptible_hangup_message`, off by default):
  - A caller who cuts in over the goodbye **cancels the hangup** and the conversation carries on, at most twice per call.
  - It only applies to prompt-based hangups.
  - **This handles the caller who changes their mind at the end. Turn it on.**
- **Backchanneling**: `backchanneling`, `_message_gap` 5 s, `_start_delay` 5 s.
- **Ignore user speech before welcome message**, and a welcome-message delay of 0–1000 ms.
- **Generate precise transcript**: shows exactly what the transcriber heard at the moment of a collision.

**Precise transcripts** are always on. After a barge-in, the transcript and the LLM context keep **only what the caller actually heard**, so the LLM doesn't believe it said the part that was cut off.

**Call tab:** **Noise cancellation** is off by default; turning it on sets 85 (range 60–100). **The venue is noisy**, so turn it on before lowering the interruption threshold.

**Transcriber choice. This is the biggest lever.**
| Transcriber | Turn settings |
|---|---|
| **Deepgram Flux** `flux-general-en` / `flux-general-multi` | Turn detection is built into the model, and barge-in is instant on StartOfTurn. `eot_threshold` 0.5–0.9 (default 0.7; higher waits for complete sentences). `eot_timeout_ms` 300 ms–3 s (default 1 s; use 2–3 s for open questions). `eager_eot_threshold` 0.3–0.9 (default 0.5) starts the LLM speculatively and cancels it on TurnResumed. The endpointing slider is hidden. |
| Deepgram nova-3 | `endpointing` (default 250). Use `mulaw` 8k on Twilio and linear16 16k on Plivo. |
| **Syl** (Bolna's own, 7 Dec) `provider:"bolna", model:"syl"` | `bolna_config.vad_threshold` 0.3–0.7 (default 0.5; use 0.55–0.6 on a noisy line). `silence_duration_ms` 200–700 (default 500; ~350 for quick yes/no, 600–700 for numbers or addresses). **Top-level `endpointing` is ignored.** |
| AssemblyAI `universal-3-6-pro` | `assemblyai_config`: `max_turn_silence`, `min_turn_silence`, `interruption_delay` 0–1000, `vad_threshold`. After a barge-in it passes the part of the agent's reply the caller heard to the STT as context. Good on short "yes/no" answers. |
| Soniox `stt-rt-v6` | Semantic end-of-turn detection and Hinglish code-switching. |
| Speech-to-speech | OpenAI Realtime `gpt-realtime-2.1` (`turn_detection_type:"semantic_vad"`, `eagerness` low/auto/high) or Gemini Live. The provider handles barge-in. **No graph agent, knowledge base, multilingual or backchanneling.** |

**Troubleshooting from the docs:**
- **The agent cuts the caller off:** raise linear delay and endpointing, leave the Fast preset, and test by dictating a 12-digit number.
- **The agent won't stop talking:** lower the word threshold and turn on noise cancellation.
- **Many "Interrupted" markers on short user lines:** noise or backchannel words are triggering barge-in, so raise the threshold.
- **Slow replies cause collisions.** Keep replies to 1–2 sentences.

---

## 3. Prompting (what the docs say works)
- Structure: **Identity and goal / Speaking style / Call flow / Guardrails**, or Personality / Context / Instructions / Guardrails.
- "You will not speak more than 2 sentences at a time." Ask one question at a time. Read numbers as words. Never read headings, variable names or tool names aloud. **Do not end the call on a question.**
- **"At each step spell out what happens on a DIFFERENT answer."** "Handle objections politely" sets a tone, but "If X, do Y and wait" is an instruction the agent can follow.
- Lines worth copying word for word:
  - "If the caller changes an input, check it before requesting a new estimate. If they only ask you to repeat a figure, use the last result."
  - "Handle [objections] whenever they come up." (This means at any step.)
  - "If the answer is unclear, ask again once."
  - "If the caller isn't interested or asks you to stop, end politely without pitching again."
  - "Say it was sent only after the function confirms success. If it fails, say you couldn't send it."
  - "Use the supplied terms and tool results as your sources… If a tool fails or a value is missing, say you can't confirm it. Never guess."
  - Off-topic: "If asked something outside your scope, say: 'I can only help with appointment scheduling today.'"
  - Digits: read them back before acting ("I have 9 8 7 6, is that right?").
- Prompt modules (type `@` or use Browse Modules): Name, Number and Email Collection, Guardrails Core, Objection Handling, Handover and Escalation, Hang-up Prompt, Acknowledgement Style, and a Healthcare Appointment template.
- **Variables.** `{{var}}` and `{var}` both work. System variables include `current_date`, `current_time`, `timezone`, `from_number`, `call_sid` and `execution_id`. Put `"timezone":"Asia/Kolkata"` in `user_data`.
  - **Gotcha:** an unresolved `{{x}}` is spoken as "{x}".
- **Hangup prompt pattern:** end only after the closing line has been said **and** the user acknowledges it, with the last message coming from the user. This avoids hanging up on someone who is changing their mind.
- **The docs' test matrix** (reuse it for our own red-teaming):
  - someone else answers the phone
  - the caller objects and then accepts
  - the caller didn't hear the figure (repeat it without calling the tool again)
  - the caller declines (don't invent a new offer)
  - a tool fails or a value is missing
- **Production test list:**
  - interrupts mid-sentence
  - silent for 15 s
  - dictates a 12-digit number
  - switches language
  - asks for a human
  - asks an off-script question
  - says "stop" or "hold on"
  - TV in the background

---

## 4. LLM choice
- **Default: `gpt-5.4-mini`** with `temperature: 1` (**required for GPT-5**, or the API returns 400), `max_tokens` ~150, `reasoning_effort:"none"` and `verbosity:"low"`. Reasoning tokens count against `max_tokens`.
- **gpt-4.1-mini stops working 31 Dec 2026.** Templates and examples still use it.
- `claude-sonnet-5` (temperature 0.2) or `gpt-5.4` if handling corrections needs more reasoning. `claude-haiku-4-5` has the fastest time to first token among Claude models.
- `gemini-3.7-flash` needs `max_tokens` ≥ 400 because it thinks first; `gemini-2.5-flash` is the stable choice.
- For the lowest latency: Groq or Cerebras through a custom LLM provider.
- Fallbacks (API only): a `fallbacks` list on the LLM, transcriber and synthesizer.

---

## 5. Graph agents: deterministic flow plus free conversation inside each node
Config: `agent_type:"graph_agent"`. The graph lives in `llm_config`: `agent_information` (the global persona), `nodes[]`, `routing_instructions`, `variable_types`.

**Nodes**
- Node types: `llm`, `static` (cached audio in about 50 ms, no LLM), or `router` (silent dispatcher with a required catch-all; API only).
- Per-node settings:
  - `number_of_words_for_interruption` (0 makes the node uninterruptible, e.g. for a disclaimer)
  - `repeat_after_silence_seconds`
  - `function_call` (forces a tool, e.g. `end_call` or transfer)
  - `rag_config`, and a per-node model override

**Edges**
- `condition_type`: `llm` (intent), `expression` (rules), `unconditional`, or `event`.
- Expression and unconditional edges are checked first, instantly and at no cost. Then a routing LLM picks among the intent edges.
- **If no edge matches, the agent stays on the node and re-asks naturally.** This is the built-in fallback for unexpected answers.
- **Gotcha:** an Always edge fires before intent routing. Give it priority 101.

**Inline extraction on edges** (`parameters`)
- Pass `allowed_values`, e.g. `["Yes","No","N/A"]` with "N/A if they ask to repeat or say something unrelated".
- Values merge into `context_data`, so they can be used as `{{x}}` in prompts and `%(x)s` in tools.
- **A later value overwrites the earlier one, which is how a mind change is handled.**
- After the call they come back as `node_extracted_data`.

**Built-in variables**
- `_node_turns`, `_total_turns`, `_silence_repeats`, `detected_language`, `recipient_data.current_hour`…
- Time variables need `recipient_data.timezone`, or they silently never match.

**Patterns**
- `_node_turns gte 2` → offer a human or transfer.
- `_silence_repeats gte 3` → goodbye.
- Edges that loop back to earlier nodes handle "actually, change the date".

**Decision-model routing** (28 Nov)
- One call scores every edge and returns a confidence, in a few hundred ms.
- Options: `typesafe`/`jev-latest`, `openai-decisions`/`gpt-6-luna`, `gemini-decisions`, `sarvam-decisions`/`sarvam-prism` (11 Dec, hosted in India).

**Real-time event injection**
- `POST /v1/call/{run_id}/events {"event":"slot_freed","properties":{…}}`.
- The agent moves along the event edge and **speaks first, without waiting for the caller**. It queues until the agent reaches a safe point and never interrupts speech.

**Debugging**
- Logs show `Routing decision (LLM): … | confidence: 0.95 | reasoning…`. A confidence below 0.6 means the edges are ambiguous.
- The response LLM sees only the **last 50 messages**.

**Other**
- MCP tools: `create_graph_agent` and `validate_graph_agent`. Full example: `/docs/graph-agent/full-example` (in llms-full.txt around line 25953).
- **Not compatible with speech-to-speech.**

---

## 6. Tools
- **Custom function:** OpenAI function-calling schema plus `"key":"custom_task"` and `value:{method: GET|POST, url, param:{"x":"%(x)s"}, api_token, headers}`.
  - Use `%(x)s` for strings, `%(x)i` for integers, `%(x)f` for floats. Names must match exactly.
  - Variables already in the prompt are filled in automatically; the LLM asks the caller for the rest. Keep `required` minimal.
  - `pre_call_message` fills the silence while the tool runs and can be set per language.
  - `strict` mode exists.
  - "Generate from cURL" builds a function from a pasted cURL command.
  - Only GET and POST are supported, so put a small proxy in front for PUT or DELETE.
- **A tool response containing an `error` field marks the call Failed, even with HTTP 200.**
- Bolna calls your API from IPs 13.203.39.153, 13.126.9.249, 13.202.133.53. Add a secret header too.
- Built-in tools:
  - Cal.com `check_availability_of_slots` and `book_appointment`. Fetch the slots, confirm one with the caller, then collect name and email. **There is no reschedule or cancel tool, so use a custom function.**
  - Transfer Call. Its description sets the triggers, e.g. "human, manager, angry". It has a pre-call webhook with `%(reason)s` and `%(summary)s`.
  - Web Search (OpenAI, no key needed).
- **Pre-call webhook** (`pre_call_webhook_param` is the on/off switch). Fire-and-forget. Point it at webhook.site to show events live during the demo.
- **Auto Reschedule** (beta): picks up "call me tomorrow at 4" from the transcript after the call and books a callback, within calling guardrails.
- **DTMF:** the caller's digits arrive as the text `dtmf_number: 98…`. Works on Plivo, Twilio and SIP, and is a fallback for mumbled digits.
- **Knowledge base:** PDF or URL. **It must be attached in the Intelligence tab**, and the language mode can't be changed later.

---

## 7. Evidence and demo material
- **Debugging page** at `platform.bolna.ai/debugging/<execution_id>`:
  - recording synced to the transcript
  - **"Interrupted" markers** and "Not sent to agent"
  - per-turn latency (transcriber, LLM, voice)
  - tool calls with response codes
  - graph routing decisions with confidence
  - Agent snapshot (the settings the call actually ran with), Extraction tab, raw payload
- Fix loop: change **one** thing, save as a new version, call again, and compare.
- **`latency_data.interruption_stats`**: `total_interruptions`, `user_interrupted_agent_count`, `agent_interrupted_user_count`, `barge_in_recovery_rate`, `longest_agent_monologue_ms`, `talk_to_listen_ratio`. **Show these before and after the fix.** `time_to_first_audio` is the delay the caller feels.
- **Extractions** (`/dispositions`):
  - Types: free text (`text`, `timestamp`, `numeric`, `boolean`, `email`, `regex`) or pre-defined options with conditions. Always include an NA option.
  - Each result has a confidence and a reasoning.
  - Test on a pasted transcript without placing a call: `POST /v2/agent/{id}/dispositions/test`.
  - Ideas: `final_appointment_time` (timestamp), `caller_changed_mind` (boolean), `outcome` (rescheduled/kept/cancelled/NA).
- **Call summary:** `call_summary_enabled` (off by default).
- `termination_reason` (since 26 Oct) explains why the call ended, e.g. `inactivity_timeout`, `agent_ended_call`, `max_duration_reached`.
- A/B testing: `version_split` across 2–4 versions.

---

## 8. Indian languages (a possible edge with Bengaluru judges)
- Write Hindi in **Devanagari**. Keep English loanwords in Latin script. Spell IDs and OTPs in English.
- Don't write language-switching instructions in the prompt; switching is automatic.
- `multilingual_config`:
  - `language_switch_trigger`: `requested_or_auto_detected`, `caller_requested`, or `locked` (added 9 Dec).
  - It switches on a full sentence in the new language, not on "okay", numbers or a single borrowed word.
- Stack: Sarvam `saaras:v4` (`language:"hi"`, not `hi-IN`) plus `bulbul:v4-flash` (`language` required). For Hinglish voices: Kalpa or Soniox.
- One line that helps a lot: "Speak the variant written for the language the caller is using. Never translate one language's variant into another."

---

## 9. Gotchas
- **Save agent** before testing. AI Edit approval does not save.
- Wait for the `completed` status, not `call-disconnected`. Cost, recording and extractions arrive about 2–3 minutes later.
- `call_terminate` defaults to 90 s.
- GPT-5 needs temperature 1.
- Keyword weights (`term:5`) only work on Deepgram nova-2 and Smallest; elsewhere they are stripped.
- Webhooks are **not retried**. Whitelist the three IPs and respond with 2xx within 10 s.
- `scheduled_at` needs a `+00:00` offset (not `Z`) and must be at least 2 minutes ahead.
- Speech-to-speech can't be combined with graph agents.
- Pricing: $0.04/min (Value) or $0.06/min (Standard), billed in 30 s pulses. Busy and no-answer calls are free. Telephony is included for India calls on Bolna's numbers.
- Never put the `bn-` API key in browser code.
- Help: `platform.bolna.ai/ask-bolna` (dashboard assistant), Slack `bolna.ai/join-slack`, status `status.bolna.ai`.
