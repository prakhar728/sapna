NOTES FROM B.md (Bolna API reference + changelogs). Caveat: this slice has NO prompting guide, NO graph-agent docs, NO barge-in page. It is mostly API plumbing plus changelogs. Interruption settings appear only as transcriber and end-of-turn knobs, listed first below.

## 1. INTERRUPTIONS, TURN-TAKING, SILENCE (the part that matters for the unrehearsed-caller test)
Page "AssemblyAI real-time transcription" (https://www.bolna.ai/docs/assemblyai). Set in agent `tools_config.transcriber`:
- Quick config: `{"provider":"assembly","model":"universal-3-6-pro","language":"en","endpointing":150,"keywords":"...","context":"...","assemblyai_config":{"max_turn_silence":2000}}`. Language is the plain code (`en`, `hi`), never `en-IN`.
- `endpointing` (default 150 ms) is the extra pause the agent leaves after the turn has ended, before it speaks. AssemblyAI itself decides when the turn ends.
- `assemblyai_config` fields, all optional:
  - `mode`: `balanced` (default), `max_accuracy`, or `min_latency`. Keep `balanced`. `min_latency` does not make the agent reply sooner.
  - `max_turn_silence` (ms): silence after which the turn always ends. Raise it for callers who pause while reading numbers or addresses.
  - `min_turn_silence` (ms): silence before AssemblyAI checks whether the caller is done. Raise it if brief pauses end turns too early.
  - `interruption_delay`: 0-1000 ms. Lower lets callers interrupt sooner.
  - `vad_threshold`: 0-1. Raise it if line noise interrupts the agent, lower it if quiet callers are missed. Default 0.2 on Universal-3.
  - `voice_focus`: `near-field` (headsets) or `far-field` (speakerphone), with `voice_focus_threshold` 0-1.
  - Defaults when unset: longest pause 1280 ms.
- Agent context, automatic on Universal-3: the agent's last spoken reply is given to the STT as context. After a barge-in it uses only the part the caller actually heard. This helps with short answers, spelled names and numbers.
- `universal-3-6-pro`: 45% fewer errors on "yes"/"no thanks", 22% less background speech, 32 languages. The old `universal` model is deprecated.
- `keywords` (up to 100 terms) and `context` (up to 1,750 chars, any script) bias recognition. Example: "Bolna, Plivo, Exotel" transcribes correctly with keywords set, and as "clivo and exodel" without them.

Syl, Bolna's in-house STT (changelog 7 Dec 2026, https://www.bolna.ai/docs/syl-transcriber):
- `transcriber.bolna_config.silence_duration_ms`: 200-700, default 500. Lower = faster replies, higher = patient with number readers.
- `transcriber.bolna_config.vad_threshold`: 0.3-0.7, default 0.5.
- Provider `bolna`, model `syl`.

Deepgram Flux (6 May 2026, https://www.bolna.ai/docs/deepgram-flux). Models: `flux-general-en`, `flux-general-multi`.
- Turn detection is built into the model, with better barge-in handling.
- `eot_threshold`: how confident the model must be before committing.
- `eot_timeout_ms`: 300 ms to 3 s.
- Eager EndOfTurn: Bolna starts the LLM speculatively. If the speaker continues (`TurnResumed`), the request is cancelled.
- OpenAI `gpt-realtime-whisper` (8 May 2026) has server-side VAD built in. Soniox has semantic endpoint detection.

Interrupt-related agent toggles:
- "Ignore user speech before welcome message" (Agent tab, all accounts since 20 May 2026): discards speech before the greeting, preventing premature interruption.
- "Allow interruption" under Engine > Final Call Message (23 Sep 2026): the caller can talk over the goodbye. The agent stops, cancels the hangup and answers. Off by default. API: `interruptible_hangup_message` in `task_config`. It applies only to prompt-based hangup, not to silence, timeout, transfer or voicemail hangups. This is a good demo of a caller who changes their mind at goodbye.
- Graph static node ending (15 Oct 2026): `"function_call":"end_call"` on a static node with no edges hangs up after the message. With Allow interruption on, the caller can still keep the call going.
- Transcripts include interruptions (16 Apr 2025, https://www.bolna.ai/docs/customizations/capturing-precise-transcripts).
- Silence/inactivity hangup, a prompt-based hangup and a hangup message exist (Feb 2025, https://www.bolna.ai/docs/outbound/hangup-calls). The "are you still there?" message auto-switches language (Jan 2026).

Language handling (mixed-language callers):
- 1 Sep 2026: the agent switches only on a full sentence in another language or an explicit request. "okay", phone numbers and OTPs don't count. It recovers on the next turn.
- 9 Dec 2026: `multilingual_config.language_switch_trigger: "locked"` pins each call to its starting language.
- Start language: `agent_data.language` on `/call`, or an `agent_language` variable.
- Per-language welcome: `welcome_message` inside `multilingual_config.languages`.
- Soniox handles mid-sentence Hinglish code-switching in one stream.

LLM latency/silence gotchas:
- Keep `max_tokens` around 150 and `agent_flow_type` "streaming".
- GPT-5-series needs `temperature: 1` (else a 400 error). `reasoning_effort` should be `none`.
- `gemini-3.7-flash` needs `max_tokens` >= 400, because thinking eats the budget and gives cut-off or empty replies. `gemini-2.5-flash` is the low-latency default.
- Recommended LLM: `gpt-5.4-mini` (Azure doc). `gpt-5.6-luna` is low-cost; on Bedrock it is `"provider":"bedrock","model":"bedrock/gpt-5.6-luna"`.
- GPT-4.1-mini stops working on 31 Dec 2026. A Gemma 4 migrator exists (https://www.bolna.ai/docs/migrating-to-gemma/overview).
- Custom LLM thinking-off: `llm_config.extra_body: {"chat_template_kwargs":{"enable_thinking":false}}` (26 Sep 2026) removes pre-reply silence.
- TTS: Cartesia `sonic-3.6` (GA, recommended, 44 languages). ElevenLabs `eleven_v4_turbo` is recommended for real-time (about 100 ms, 74 languages). It ignores speed and similarity_boost, and Stability rounds to 0/0.5/1. Turbo v2.5 is deprecated by ElevenLabs.
- Pronunciation list (up to 100 words, ElevenLabs and Cartesia sonic-3+) via `pronunciation_rules` on the synthesizer. You can play a word in the dashboard before saving. Good for brand names.

## 2. PROMPTING / VARIABLES / CONTEXT INJECTION
- `POST /call` body: `agent_id`, `recipient_phone_number` (E.164) required. Optional: `from_phone_number`, `user_data`, `scheduled_at`, `agent_version_id`, `agent_data` (overrides `voice_id`, `language`).
- `user_data` example: `{"customer_name":"Asha","appointment_day":"Friday"}`. The prompt uses `{customer_name}`. Single braces still work.
- 27 Aug 2026: nested JSON variables with `{{customer.name}}`, `{{orders.0.id}}`, `{{score_trend}}` (renders the whole object). The first path segment must be a top-level key. Works in `user_data`, the Web Call SDK `userData`, incoming caller ID, and graph nodes. Prompts that contain JSON no longer break variable substitution. An unresolved `{{x}}` shows as `{x}` in the transcript.
- Built-in variables: `{current_date}`, `{current_time}`, `{timezone}` (18 Mar 2026). Timezone/timestamp is injected by default.
- Context injection cap is 25 KB (https://www.bolna.ai/docs/prompting/using-context).
- Prompt editor: `@` mentions tool functions (20 Dec 2025). Typed chips, live token counter, prompt library (13 May 2026). The AI edit button (9 Sep 2026) lets you chat "ask for the order number first" and gives a diff to approve.
- Studio / Auto Build (13 Jun 2026): Agent Studio > New Agent > Auto Build. A 3-step form (Identity & Goal, Conversation, Closing) or a PDF/DOCX/TXT/CSV upload generates a full production prompt, runs a safety check and auto-picks a voice (https://www.bolna.ai/docs/agent-setup/studio). Fastest route to a working agent.
- Template library (15 Sep 2025), including Dentist Appointment, Salon Booking, Front Desk, Reminders, COD Confirmation, Customer Support, Surveys and more (e.g. https://www.bolna.ai/docs/agent-templates/dentist-appointment-agent). Clone one and tweak it.
- In-call rescheduling: Auto Reschedule toggle (2 Jan 2026). The requested time is validated against `calling_guardrails` `call_start_hour`/`call_end_hour`, else the prompt, else a 9 AM-9 PM default, and rejected if outside (16 Mar 2026). Relevant to an appointment-rescheduling demo.
- Custom function tools: import from curl (22 Apr 2026). `strict` mode makes calls follow the schema (Mar 2025). Custom headers are supported. Pre-call webhook: `pre_call_webhook_param` (the on/off switch) and `pre_call_webhook_url`, with `%(field)s` substitution (https://www.bolna.ai/docs/tool-calling/pre-call-webhooks). Custom functions call APIs with GET or POST. Web Search tool (8 Oct 2026): `web_search` in `tools_config`, providers OpenAI, Exa, Firecrawl, Parallel. Transfer Call tool: SIP URI with `sip_headers` (25 Aug 2026, Plivo only), plus a pre-call webhook.

## 3. GRAPH AGENTS / WORKFLOWS (only changelog and API facts in this slice)
- Graph agents launched 4 May 2026. Per-node prompts, edges and transitions. Static nodes are pre-cached audio with zero LLM cost. Event injection drives proactive transitions from external events mid-call (https://www.bolna.ai/docs/graph-agent/introduction).
- Visual editor (22 Jun 2026): canvas, test flow, versions.
- Router nodes (2 Jul 2026): silent dispatch. Edges are evaluated in order: expression edges, then intent edges, then a required catch-all.
- Typed variables (23 Jun 2026): `variable_types` map (`string`/`number`/`boolean`) so "18" compares to 18.
- Per-node tools (23 Jun 2026): `"scope":"node","nodes":[...]` in `tools_params`. End call per node: `function_call:"end_call"` with `hangup_after_LLMCall:false`.
- Inline extraction on edges (8 Oct 2026): parameter `description` and `allowed_values`. Values are returned as `node_extracted_data` on the execution and webhook, e.g. `{"availability":"Yes","callback_hour":18}`. Reserved names are rejected: `reasoning`, `confidence`, `recipient_data`, `detected_language`, and names starting with `_`.
- Decision-model routing (28 Nov 2026, https://www.bolna.ai/docs/graph-agent/decision-models): the model scores all edges in one call. `routing_provider` is `typesafe` (Jev), `openai-decisions` or `gemini-decisions`. Sarvam Prism (11 Dec 2026) is `sarvam-decisions`, hosted in India. Reasoning routers default to `low` effort.
- Global KB across all nodes via top-level `rag_config`, with `vector_ids`. Multilingual static messages: `static_message` as a `{"hi":"..."}` map.
- Workflows (beta) are separate from calls: a graph of agent/WhatsApp/API/wait/retry/end nodes with versioned drafts. API: `POST /workflows`, `PUT .../draft` (`expected_revision`), `/validate`, `/publish`, `/run`, `/workflow-campaigns`. Docs start at https://www.bolna.ai/docs/workflows/introduction. Not needed for a hackathon demo.

## 4. FASTEST BUILD / TEST / DEMO PATH
- Dashboard: Auto Build (Studio), or clone a template, then use "Get a call from agent" for a test call.
- Trial accounts can call only verified numbers. Verify the recipient once via the one-time code under "Get a call from agent", or call from a number you own. The recipient number is checked on `/call`; `400 Trial accounts can only make calls to verified phone numbers`.
- Web calls (browser) exist since Feb 2025, so no phone is needed. Web Call SDK `@bolna/web-call` is beta, enabled on request (https://www.bolna.ai/docs/developer-resources/sdks/web-call). Live transcript on web calls (17 Dec 2026): set `transcript` to `final` or `interim` at call creation, needs `@bolna/web-call` 3.2.0.
- Save agent as a new version, test on a call, then Make live (agent versions API, 5 Nov 2026). Run a test on a non-live version with `agent_version_id` on `POST /call`. This fits the "fix and re-run" step: change the prompt, save as a version, call again. A/B testing across versions on batches is `version_split` (14 Nov 2026).
- CLI (beta, 19 Jul 2026): `go install github.com/bolna-ai/cli/cmd/bolna@latest`. Agents, calls and transcripts from the terminal. `bolna docs search <q>`, `bolna docs fetch <page>`.
- MCP server: `https://mcp.bolna.ai/api/mcp` with header `Authorization: Bearer <BOLNA_API_KEY>`. Create agents, place calls, debug, from Claude or Cursor. Claude connector (limited) at https://claude.ai/directory/bolna. The docs tool is `get_execution_debug`.
- Skills: `npx skills add bolna-ai/skills` (28 skills). Useful ones: `create-agent`, `make-call`, `debug-bolna-calls`, `agent-from-brief`, `test-agent` ("call, read, fix, retest"), `audit-agent`, `bolna-graph-agents`. Example: "My Bolna call has a long silence before each response - debug it." Set `export BOLNA_API_KEY=...`.
- Ask Bolna (https://platform.bolna.ai/ask-bolna): dashboard assistant for questions, prompt help and looking up your calls (200k tokens/day).
- Demo visuals:
  - Debugging page (5 Oct 2026): https://platform.bolna.ai/debugging/<execution_id>. Shows the recording, a per-turn latency chart (transcriber, LLM, voice), a transcript linked to the audio with interruptions marked, tool calls, cost and raw logs. Also an Extraction tab, and an LLM `reasoning_content` field in the logs. Runbook: https://www.bolna.ai/docs/troubleshooting/debugging-runbook.
  - `GET /executions/{id}/debug?include=execution,progression,logs` returns everything in one request.
  - Extractions: dispositions with typed free text (`timestamp`/`numeric`/`boolean`/`email`/`regex`) or objective options (`objective_options` with conditions), each with `confidence` (0-1) and `reasoning`. Example output: `{"subjective":"user@example.com","confidence":0.95,"confidence_label":"High","reasoning_subjective":"..."}`. Test them on a pasted transcript with `POST /v2/agent/{agent_id}/dispositions/test`. Handy for outcomes such as "rescheduled / kept / cancelled".
  - Call summary: set `call_summary_enabled: true` (off by default) to get `summary` and `extracted_data.General."Call Summary"`.
  - Rate call 1-4 with a note (29 Apr 2026).

## 5. GOTCHAS / LIMITS / DEPRECATIONS
- Wait for status `completed`, not `call-disconnected`. Cost, recording, duration and `extracted_data` are empty until then. Status flow: queued, initiated, ringing, in-progress, call-disconnected, completed. Terminal failures: no-answer, busy, failed, canceled, stopped, error, balance-low (poll every 5 s).
- `termination_reason` (26 Oct 2026, 33 values) says what actually happened, e.g. `inactivity_timeout`. Read it rather than `status`. https://www.bolna.ai/docs/post-call/termination-reasons
- `scheduled_at` needs a numeric offset (`+00:00`), never `Z` (which gives a 500), and at least 2 minutes ahead.
- A newly bought number can return 429 with `retry_after_seconds` for up to 3 min.
- Rate limits: 500/min on `/call`, `/v2/agent/{id}` and executions, 1000/min elsewhere. Concurrency is visible in `GET /user/me`.
- Webhook source IPs: `13.203.39.153`, `13.126.9.249`, `13.202.133.53`. Return 2xx fast. Webhook deliveries are visible in Debugging.
- Recording URLs: `https://api.bolna.ai/recordings/call/{execution-id}`. API key auth becomes mandatory the week of 30 Nov 2026, so send your key. The presigned link expires after 24 h.
- Max call length is 40 min (May 2025).
- Skip (boilerplate): SIP trunks (/trunk API, legacy /sip-trunks deprecated), compliance/KYC/DLT, number buying ($5/month), sub-accounts, WhatsApp calling (inbound only), India data residency, billing (Value $0.04/min, Standard $0.06/min, INR payments), Truecaller verification.
- Legacy Custom Analytics/`custom_extractions` retired 18 Sep 2026, so use Extractions.

## NEWEST FEATURES (late 2026, newest first)
- 17 Dec: live transcripts on web calls.
- 11 Dec: Sarvam Prism routing; pronunciation preview.
- 9 Dec: language lock; GPT-4.1-mini to Gemma 4 migrator; Migration Kit `bolna migrate` (from Retell/LiveKit/Pipecat/ElevenLabs/Vapi).
- 7 Dec: Syl end-of-turn and VAD per agent.
- 3 Dec: MCP-driven Skills (`agent-from-brief`, `debug-bolna-calls`, `test-agent`).
- 28 Nov: decision-model routing.
- 5-16 Nov: agent versions, A/B tests, Extraction tab in Debugging; Soniox v6; Sarvam LLM `sarvam-105b-conversations`; Mandarin (`zh`).
- Oct: Debugging page, debug API, `termination_reason`, web search tool, SIP trunks, welcome per language, AssemblyAI session settings.
- 31 Aug: speech-to-speech Realtime agents (OpenAI Realtime or Gemini Live): https://www.bolna.ai/docs/speech-to-speech. Knowledge base, graph and multilingual agents stay on the standard setup.

COVERAGE: read lines 1-6594 of 6594