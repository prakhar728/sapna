NOTES ON BOLNA DOCS SLICE D (Deepgram Flux ... Graph agents ... Import voices). Page title in [brackets]; URLs are given only as they appear in the text.

=== 1. INTERRUPTIONS / BARGE-IN / TURN-TAKING (highest priority) ===

[Deepgram Flux transcriber] (https://www.bolna.ai/docs/deepgram-flux)
- Flux has turn detection built into the model and needs no external VAD. Events: StartOfTurn (fires when speech starts, so Bolna can interrupt playback with zero VAD delay), EagerEndOfTurn, TurnResumed, EndOfTurn.
- Models: `Flux (English)` and `Flux (Multilingual)`. Multi is `flux-general-multi` and identifies the language per turn. In the plain Deepgram page the model names are `flux` and `flux-multilingual`.
- `eot_threshold`: range 0.5-0.9, step 0.05, default 0.7.
  - 0.5 responds sooner but may cut the speaker off.
  - 0.9 waits longer and gives fewer false endings on incomplete sentences.
- `eot_timeout_ms`: max silence before a forced EndOfTurn. Default 1s. Options: 300, 400, 500, 600, 700, 800, 900 ms, 1s, 2s, 3s. Use 2-3s for open-ended questions.
- `eager_eot_threshold`: a toggle plus a threshold, range 0.3-0.9, default 0.5.
  - With it on, Bolna starts the LLM speculatively on EagerEndOfTurn.
  - If the caller keeps talking (TurnResumed), the speculative request is cancelled.
  - Tip from the doc: 0.4-0.5 gives the lowest perceived latency. If you see mid-sentence interruptions, raise it or turn it off.
- Keywords: `"keywords": "Bolna, Plivo, Exotel"`. Flux uses keyterm prompting. Weights are stripped (`term:number` becomes `term`). Budget is about 500 tokens. There is no `context` field.

[Deepgram real-time transcription] (https://www.bolna.ai/docs/deepgram-transcriber)
- Quick config: `"transcriber": {"provider":"deepgram","model":"nova-3","language":"en","stream":true,"encoding":"linear16","sampling_rate":16000,"endpointing":250}`
- `endpointing` is the ms of silence before a final transcript. Default is 250.
  - 250: fluent English speakers.
  - 350-500: non-native speakers, elderly callers, or callers who pause mid-sentence.
  - 100-150: fast scripts, but it may interrupt on pauses.
- FAQ "agent interrupting callers mid-sentence": raise `endpointing` to 350-500ms. Fillers like "um" and "uh" need a higher value.
- The full graph example uses `"endpointing": 700` with `language: "multi-hi"`.
- Model list:
  - `nova-3` is the English default and fastest.
  - `nova-2` covers 30+ languages.
  - Variants: `nova-2-phonecall`, `nova-2-conversationalai`, `nova-2-meeting`, `nova-2-medical`, `nova-2-finance`, `nova-2-atc`, `nova-2-drivethru`, `nova-2-automotive`, `nova-3-medical`.
- Set `language` explicitly. Auto-detect adds 100-200ms.
- Keywords: nova-3 and Flux use keyterm prompting with no weights. nova-2 uses the older keywords parameter with weights (`Bolna:5, Plivo:3`). 20-50 terms is best.
- Encoding: Plivo and Exotel use linear16 at 16000. Twilio uses mulaw at 8000. A mismatch degrades accuracy.

[Gemini Live (speech to speech)] (https://www.bolna.ai/docs/gemini-live)
- Config key: `"s2s": {"provider":"gemini_live","provider_config":{"model":"gemini-3.1-flash-live-preview","voice":"Kore","language":"en-US","end_sensitivity":"END_SENSITIVITY_LOW"}}`
- Barge-in is decided by the provider.
- `start_sensitivity`: `START_SENSITIVITY_HIGH` detects the caller starting to speak more readily.
- `end_sensitivity`: `END_SENSITIVITY_LOW` waits longer before ending the caller's turn. Use it if the agent talks over callers who pause.
- `vad_silence_duration_ms`: default 600. Google's guidance is 500-800. Below that, utterances fragment. Above it, the caller waits on every reply. Raise toward 800 for pausers.
- `vad_prefix_padding_ms`: unset by default.
- `enable_session_resumption`: default true. Gemini caps an audio session at about 15 minutes.
- `enable_context_compression`: default true.
- Models: `gemini-3.1-flash-live-preview` (default) and `gemini-2.5-flash-native-audio-preview-12-2025`. Both are preview, with tighter rate limits.
- 30 voices (Kore, Puck, Charon, Aoede, Fenrir, Zephyr, Leda, Orus and others).
- Cost grows faster with call length, because the conversation is resent every turn.

[Gemini transcriber] (https://www.bolna.ai/docs/gemini-transcriber)
- Model: `gemini-3.5-transcribe-live`. Interim results stream continuously, so barge-in stays responsive. Each turn is finalized when the caller pauses.
- Set `language` explicitly. Supported codes: en, en-IN, en-GB, hi, es, fr, de, it, pt, nl, ar, id, ta, te, kn, ml, mr, gu, bn.

[ElevenLabs transcriber] (https://www.bolna.ai/docs/elevenlabs-transcriber)
- Model: `scribe_v2_realtime`. About 150ms latency and 90 languages. Uses a VAD commit strategy with configurable silence thresholds of 0.3 to 3.0 s.
- Keywords: up to 50 terms, no weights.
- Encoding is auto-set: Twilio mulaw 8k, Exotel/Plivo linear16 8k, web calls linear16 16k.

[Gladia] (https://www.bolna.ai/docs/gladia)
- Model: Solaria, under 300ms latency, 100+ languages.
- Supports code-switching (Hinglish) and has configurable endpointing.
- Audio enhancer is on for telephony. Custom vocabulary goes in `keywords`, with no weights.

=== 2. GRAPH AGENTS (state, routing, mind-changes, silence, unexpected answers) ===

[Graph agents] (https://www.bolna.ai/docs/graph-agent/introduction)
- Use a graph when the call has stages (greet, qualify, collect, confirm, close) or needs deterministic transitions. For a single objective, use `simple_llm_agent`.
- Node fields:
  - `id`, `prompt`, `edges`, `examples` (per-language sample responses), `node_type` ("llm" | "static" | "router").
  - `static_message`, `description` (the router's objective), `repeat_after_silence_seconds`.
  - `number_of_words_for_interruption`: per-node override. 0 disables interruption.
  - `routing_model`, `function_call`, `rag_config`.
- If no edge matches, the agent stays on the current node and re-asks naturally. This is the unexpected-answer fallback.
- After every customer message, a routing LLM evaluates the LLM edges on the current node and picks one. Expression and unconditional edges are evaluated first, instantly and at no cost.
- Config path: `agent_config.tasks[].tools_config.llm_agent` with `agent_type:"graph_agent"` and `llm_config`. The graph lives in `llm_config` (`agent_information`, `routing_instructions`, `current_node_id`, `nodes[]`, `rag_config`, `variable_types`).
- `llm_config` defaults:
  - `model`: `gpt-4.1-mini`.
  - `routing_provider`: groq if a Groq key is configured, else openai.
  - `routing_model`: `gpt-4.1-mini` on OpenAI/Azure, `llama-3.3-70b-versatile` on Groq.
  - `routing_max_tokens`: 250 (150 for GPT-5).
  - `routing_reasoning_effort`: GPT-5 only. `minimal` is valid only on gpt-5, gpt-5-mini and gpt-5-nano. Use `none` on 5.1 and later.
  - GPT-5 models require `temperature: 1`.
- `agent_information` is the global persona and guardrail prompt, sent on every LLM call. Keep it short.
- Node prompt template (quoted from the page): "Collect the customer's 10-digit order number. ASK: 'Can you please share your 10-digit order number?' VALIDATION: - Accept only numeric input, exactly 10 digits. - Expand spoken phrases: 'double four' becomes 'four four'. - If the customer gives fewer or more digits, ask once more politely. - After 2 failed attempts, offer to transfer to a live agent. FORMAT: Confirm the number in groups of 3-3-4 ... Spell each digit as a word."
- "One node, one job."
- MCP tools: `create_graph_agent`, `get_graph_agent`, `update_graph_agent`, `validate_graph_agent` (Bolna MCP server, https://www.bolna.ai/docs/mcp-server).

[Edges & routing] (https://www.bolna.ai/docs/graph-agent/edges-and-routing)
- Edge fields: `to_node_id`, `condition`, `condition_type` (llm | expression | unconditional | event), `expression`, `event_name`, `function_name`, `function_description`, `parameters`, `priority`.
  - Default priority is 0 for expression, unconditional and event edges, and 100 for llm edges. Lower fires first.
- Expression operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `in`, `not_in`, `exists`, `not_exists`. Use `logic: "and" | "or"`.
- Built-in variables:
  - `recipient_data.current_hour`, `current_minute`, `current_weekday` (lowercase), `current_day`, `current_month`, `current_year`, `current_date`, `current_time`, `timezone`, `user_number`.
  - `detected_language` (top-level), `_node_turns` (resets on each transition), `_total_turns`, `_silence_repeats`.
- Time variables only work if `recipient_data.timezone` is set on the call. Otherwise they silently never match.
- Typed variables: `variable_types: {"recipient_data.age":"number","recipient_data.hold_status":"boolean","plan_tier":"string"}`. This is needed because values often arrive as strings.
- Inline extraction with `parameters`:
  - Short form: `{"order_id":"string"}`.
  - Long form: `{name:{type, description, allowed_values}}`.
  - Example from the page: `"availability":{"type":"string","description":"Yes if they can talk now... No if they cannot (driving, in a meeting, busy). N/A if they ask to repeat or say something unrelated.","allowed_values":["Yes","No","N/A"]}`.
  - Extracted values merge into `context_data`. Use `{{order_id}}` in prompts and `%(order_id)s` in API tools.
  - A later value with the same name overwrites the earlier one. This is how a mind-change or retry replaces the earlier answer.
  - Reserved names: `reasoning`, `confidence`, `recipient_data`, `detected_language`, and anything starting with `_`.
  - Post-call, the values come back as `node_extracted_data` (in Get execution and the webhook).
- Patterns:
  - Auto-escalate: `_node_turns gte 2` goes to a transfer node.
  - Working hours: `current_hour gte 10` and `lt 18`.
- `routing_instructions` example: "You are the Routing System for this conversation. Analyze the user's input and the available edges. Select the edge whose condition best matches. If no edge matches, stay on the current node." It supports `{{variable}}`.

[Managing transitions] (https://www.bolna.ai/docs/graph-agent/managing-transitions)
- Editor trigger types: Intent (LLM), Rule (expression), Always (unconditional), plus Event.
- Write conditions as factual statements, specific and mutually exclusive. Good: "Customer confirms they want to proceed with purchase". Bad: "Customer is interested".
- Gotcha: an Always edge fires before the routing LLM. Give it priority 101 so Intent edges are evaluated first.
- Priority validation warns on duplicate priorities.

[Decision-model routing] (https://www.bolna.ai/docs/graph-agent/decision-models)
- One call scores every LLM edge and returns the chosen edge plus a confidence. It generates no text and takes a few hundred ms. It handles ambiguous or partial answers better.
- Providers (`routing_provider` / `routing_model`):
  - `typesafe` / `jev-latest` (Jev), $0.042 per 1M input tokens.
  - `openai-decisions` / `gpt-6-luna`, $0.10 per 1M.
  - `gemini-decisions` / `gemini-decision-1`, $0.10 per 1M.
  - `sarvam-decisions` / `sarvam-prism`, $0.043 per 1M. Hosted in India.
- Edges with `parameters` add a second platform routing LLM call, about 1s total. If it cannot fill the parameters, the call stays on the current node.
- Fallback: if the decision model errors, that turn goes to the platform routing LLM. After a timeout or 3 failures in a row, the rest of the call goes to it.
- Not accepted with a decision model: `routing_reasoning_effort` and a per-node `routing_model`. Saving either is rejected.
- Write conditions that say when the move applies ("The caller confirmed the delivery address"), not labels ("address").

[Router nodes] (https://www.bolna.ai/docs/graph-agent/router-nodes)
- A silent dispatcher. It never speaks and resolves to a speaking node in the same turn.
- Phases: (1) expression edges, (2) one intent LLM call, (3) the unconditional catch-all. The catch-all is always a fallback.
- Constraints: at most one routing-LLM call per turn. A router must have an unconditional catch-all. No event edges. No `prompt` or `static_message`. No cycles. Edge targets must exist.
- Router nodes are JSON/API-only for now. The editor does support adding a Router Node (Add Node dialog), but the router page says visual editor support is coming.
- Example `topic_router`: an escalation expression `_total_turns gte 12` routes to `human_handoff`. Intent edges go to billing, tech_support and sales. The catch-all goes to `clarify`.
- Pass call-time data as `user_data`. It is read as `recipient_data.customer_tier`.

[Static nodes & silence repeat] (https://www.bolna.ai/docs/graph-agent/static-nodes)
- A static node (`node_type:"static"`, `static_message`) plays cached audio in about 50ms with no LLM. TTS characters are still billed. Re-save the agent after any text change to rebuild the cache.
- LLM node latency is about 800ms.
- `static_message` can be a per-language map: `{"en":..., "hi":..., "ta":...}`.
- `repeat_after_silence_seconds` works on both static and LLM nodes.
  - The silence timer fires and `_silence_repeats` increments.
  - Expression edges are checked.
  - If none match, the node replays. A static node replays the same audio. An LLM node regenerates with `[silence]` in its history and rephrases.
  - `_silence_repeats` resets on transition.
- Example: greeting with `repeat_after_silence_seconds: 8` and an edge `{"variable":"_silence_repeats","operator":"gte","value":3}` to `goodbye`.
- Static goodbye that ends the call: `function_call:"end_call"` on a static node with no edges. The whole message plays first. If `interruptible_hangup_message` is on, an interrupting caller keeps the call alive and the message replays.
- Silence-handling summary for demos: LLM node with `repeat_after_silence_seconds: 10` plus an `_silence_repeats gte 3` escalation edge.

[Managing nodes] (https://www.bolna.ai/docs/graph-agent/managing-nodes)
- Roles: Start > Closing > Function > Static > LLM.
- Node override "Words to interrupt": 0-10, starting at 3. Setting 0 means no interruption, which suits a legal disclaimer.
- Per-node LLM overrides: model and provider, temperature, max tokens, reasoning effort.
- `function_call` forces `tool_choice` on a node (for example, a transfer node).
- Per-node knowledge base: `rag_config`.
- A node's `examples` field gives per-language sample phrasing.
- Create a node by double-clicking the canvas, dragging from a handle, or using Insert Node on an edge.

[Agent setup (graph)] (https://www.bolna.ai/docs/graph-agent/settings)
- Conversation settings:
  - Welcome message delay (default 0).
  - Hang up after silence.
  - Call terminate (hard timeout).
  - Number of words for interruption (lower means more interruptible).
  - Backchanneling: Enabled, Start delay, Message gap. Plays fillers like "Mm-hmm".
  - Online check: Trigger after, Check message ("Are you still there?"), multilingual object.
  - Voicemail detection: Detection duration.
  - Discard pre-welcome utterance: drops a "Hello?" said before the welcome message finishes.
- The welcome message supports `{{variable}}` and per-language Translations.
- STT and TTS "Advanced config" is a JSON editor. "Extra agent config" is a JSON editor for unexposed keys. Unknown keys are dropped.

[Real-time event injection] (https://www.bolna.ai/docs/graph-agent/event-injection)
- Endpoint: `POST https://api.bolna.ai/v1/call/{run_id}/events` with body `{"event":"link_opened","properties":{"step":"verify"}}`. Returns 202 on success and 404 if the call is not active.
- An edge needs `condition_type:"event"` and `event_name`.
- `properties` merge into `context_data`, so they can be used as `{{var}}` or in expression edges.
- Timing:
  - Events never interrupt speech. They are queued until the agent is at a safe point.
  - If the user is speaking when the event resolves, the node transitions but proactive speech is skipped.
  - An event with no matching edge still merges its properties.
  - A static target node responds in about 50ms. An LLM target node takes about 800ms.
- Demo idea: payment_completed, link_opened or similar from a tiny script or the MCP `send_graph_agent_event` tool.
- The `run_id` comes from `POST /call`.

[Tools & knowledge base] (https://www.bolna.ai/docs/graph-agent/tools-and-rag)
- Transfer tool: `{"key":"transfer_call","name":"transfer_call_main","description":"Use when the customer requests a human agent.","pre_call_message":"Transferring you now, please hold..."}`. In `tools_params` use `url:null`, `param:{call_sid:"%(call_sid)s", call_transfer_number:"+91..."}`, `method:"POST"`.
- Custom tool:
  - `key:"custom_task"`, `name`, `description`, `parameters` (JSON schema), `pre_call_message` ("Just a moment, let me check that...").
  - Reference it in a prompt as `@fetch_order_status`.
  - `tools_params` takes `url`, `param` using `%(order_id)s`, `method`, `headers`.
- `scope:"node"` plus `nodes:[...]` limits a tool to specific nodes. Scoping tools cuts wrong calls.
- Ending the call: `function_call:"end_call"` on a node. Set `hangup_after_LLMCall:false` in `task_config` so only those nodes can hang up. The default `true` lets the LLM decide.
- RAG: `rag_config: {vector_store:{provider_config:{vector_id | vector_ids:[...]}}, similarity_top_k: 10}`.
  - It can be global or per node, and a node's own setting overrides the global one.
  - A retrieval failure is silent.
  - Retrieval adds latency.

[Variables] (https://www.bolna.ai/docs/graph-agent/variables)
- `{{token}}` works in prompts, the welcome message and edge conditions. Expression edges use bare names with no braces.
- The Variables panel in the editor auto-discovers tokens and lets you set test values. They are sent as `user_data` on a test call and saved locally per agent. Types: auto | string | number | boolean | null.

[Testing your agent] (https://www.bolna.ai/docs/graph-agent/testing)
- Test agent tab: "Chat with agent" is a text simulation with no phone. It shows the active node and is the fastest way to verify routing and prompts. It does not test TTS, STT or latency.
- "Get call from agent" places a real outbound call. On trial accounts, or from a shared Bolna number, the number must be verified by SMS code first (Send code, then Verify and call). Save the agent before testing. It consumes credits.

[Debugging graph agents] (https://www.bolna.ai/docs/graph-agent/debugging)
- Each turn logs `Routing decision (LLM): transition_to_offer_pitch | confidence: 0.95 | reasoning: ... (latency: 210.4ms)`, or `Routing decision (deterministic): -> after_hours ...`.
- `stay_on_current_node` still produces a response.
- Confidence below 0.6 suggests ambiguous edges.
- Common fixes:
  - Re-asking loop: read `reasoning`, loosen the condition, add a broader fallback edge.
  - Wrong node: overlapping conditions.
  - Skipped node: an expression edge such as `_node_turns gte 1` fired too early.
  - Time expression never fires: missing timezone.
  - Forgets context on long calls: the response LLM sees only the last 50 messages, so persist state in `context_data`.
  - Static node plays old text: re-save.
  - Event with no speech: the call ended, the event name does not match an edge on the current node, or the user was speaking.
- Raw logs: Get Execution Raw Logs API, or Monitor -> Debugging -> Execution logs tab in the dashboard.

[Validation] (https://www.bolna.ai/docs/graph-agent/validation)
- Blocking errors: no nodes, duplicate or missing IDs, no start node, missing transition target, unreachable tool, bad parameters, invalid condition_type, invalid expression or operator, knowledge base with no vectors.
- Warnings: unreachable node, empty LLM prompt, static node without a message, empty intent condition, duplicate priorities.

[Full example] (https://www.bolna.ai/docs/graph-agent/full-example)
- Complete JSON for a demo graph agent, with these pieces:
  - Nodes: `welcome`, `collect_order`, `payment_confirmed` (static), `transfer_call` and `closing` (static).
  - Settings: `task_config {optimize_latency:true, call_terminate:600, hangup_after_LLMCall:true}`, `llm_config {model:"gpt-4.1-mini", max_tokens:200, temperature:0.2}`, `routing_max_tokens:250`.
  - Synth: `{"provider":"elevenlabs","stream":true,"caching":true,"buffer_size":220,"audio_format":"wav","provider_config":{"model":"eleven_v4_turbo","temperature":0.5}}`.
- For post-call extraction (disposition, sentiment), add an extraction task. See https://www.bolna.ai/docs/prompting/using-extractions.

[Graph agents vs workflows] (https://www.bolna.ai/docs/graph-agent/graph-agents-vs-workflows)
- Graph agents control branching inside one call. Workflows (beta) handle branching between calls, such as retries, WhatsApp follow-ups and campaigns.
- If one prompt is enough, use a standard agent.

[Import & export] (https://www.bolna.ai/docs/graph-agent/import-export) and [Version history] (https://www.bolna.ai/docs/graph-agent/version-history)
- Export or import the graph JSON from the toolbar. Importing replaces the whole graph.
- Every save creates a version. Click Restore to roll back. Variable test values are not exported.

[Editor] (https://www.bolna.ai/docs/graph-agent/using-the-editor)
- Open it via Build -> Graph Agent -> Create (blank or template).
- Toolbar: Add node, Import, Export, Auto layout, Undo/Redo, Search, Variables, Version history, Validate, Save.
- Esc clears the selection.

=== 3. WEB CALLS / FASTEST WAY TO TEST (no phone needed) ===

[Web Call SDK] (https://www.bolna.ai/docs/developer-resources/sdks/web-call)
- Package `@bolna/web-call` v3.1.0. CDN pins in the page are v3.2.0.
- Quick start:
  - `new BolnaWebCall({sessionUrl:"/api/bolna-session"})`.
  - Events: `call-start`, `call-end`, `error`, `state-change`, `volume-level`, `transcript`.
  - `button.onclick = () => call.start()`. It must be called from a click.
- Backend: POST `https://api.bolna.ai/web-call/session` with `Authorization: Bearer <bn- key>` and body `{agent_id, user_data}`. Sessions last about 120s and are single-use. The `bn-` key must never go in the browser.
- `userData` fills `{{name}}` and `{{order_id}}` in the prompt and welcome message. Nested JSON works (`{{customer.name}}`, `{{orders.0.id}}`). The cap is 50KB.
  - In `sessionUrl` mode, your backend must forward `user_data`, or it is silently dropped.
- A multilingual call starts with `agent_data.language:"hi"` in the mint request, or `userData.agent_language`.
- Echo cancellation is on, and headphones are best.
- Closing the tab hangs up.

[Web Call SDK API reference] (https://www.bolna.ai/docs/developer-resources/sdks/web-call-api)
- The constructor takes exactly one source: `sessionUrl`, `getSession`, `session`, or `publicKey`+`agentId`. `publicKey` (pk_...) means no backend.
- Methods: `start`, `stop`, `setMuted`, `isMuted`, `getState`, `getRunId`, `getTranscript`.
- States: idle, connecting, ringing, active, ended.
- Live transcript (SDK 3.2.0): `transcript: "final"` or `"interim"`.
  - Each line has `id`, `role` (user|assistant), `text`, and `interrupted:true` when the caller cut the agent off. When that happens, the agent line is re-sent with only the words the caller heard.
  - Also `removed` and `interim`.
  - This is a great visual demo of interruptions.
- Error codes: `mint_failed`, `at_capacity`, `microphone_denied`, `connect_failed`, `call_rejected`, `autoplay_blocked`, `already_active`.

[Web widget] (https://www.bolna.ai/docs/developer-resources/sdks/web-widget)
- Zero-backend voice button.
  - Dashboard: Developers -> Web widget tab -> create a widget key (allowed domains, allowed prompt variables, limits). Then choose a style and copy the code.
  - Code: `<bolna-widget agent-id="..." public-key="pk_..." variant="pill"></bolna-widget><script src="https://cdn.jsdelivr.net/gh/bolna-ai/web-call@v3.2.0/dist/bolna-widget.min.js" async></script>`.
- `localhost` and `127.0.0.1` are allowed for local testing. The dashboard preview places real test calls.
- Variants: pill, orb, button, card. Attributes include `variables='{"name":"Asha"}'`, `language`, `transcript`, `theme`, `color`, `position`.
- Limits (defaults): 30 new calls/min, 500/day, 3/min per visitor IP, 20/day per visitor, longest call 600s. Max 10 active keys.

[Mobile SDKs] (https://www.bolna.ai/docs/developer-resources/sdks/web-call-platforms)
- React Native, Flutter, iOS and Android SDKs exist. They use the same session route.

[Starter templates] (https://www.bolna.ai/docs/developer-resources/sdks/web-call-templates)
- Next.js `app/api/bolna-session/route.js` (copy-paste). Plain HTML plus `server.mjs` on port 8787.

[Developer resources] (https://www.bolna.ai/docs/developer-resources/overview)
- Surfaces: SDKs, REST API, Bolna MCP (https://www.bolna.ai/docs/mcp-server), Bolna Skills (https://www.bolna.ai/docs/skills), CLI (https://www.bolna.ai/docs/cli/introduction), open-source core (https://github.com/bolna-ai/bolna, MIT).
- LLM-friendly docs: https://www.bolna.ai/docs/llms-txt and AGENTS.md (https://www.bolna.ai/docs/agents-md).
- Slack: https://www.bolna.ai/join-slack

[Choose how to build] (https://www.bolna.ai/docs/get-started/choose-how-to-build)
- Agent Studio (https://www.bolna.ai/docs/agent-setup/studio) generates a call-ready agent from a description. This is the fastest start.
- Other routes: tabbed agent builder, graph agents, workflows (beta), REST API (4 API calls, https://www.bolna.ai/docs/quickstarts/api), MCP server and skills (build from Cursor or Claude Code), and the CLI.
- No-code triggers exist for Make, n8n, Zapier and Google Sheets.
- Anything made in the dashboard is editable over the API, and the reverse is also true.

[Moving to Bolna] (https://www.bolna.ai/docs/get-started/coming-from-another-platform)
- Terminology: Assistant = Agent, Call log = Execution, Structured data = Extractions, Campaign = Batch, Squad = Graph agent.
- Migration kit: `npx @bolna/migrate`.
- Gotcha: wait for the `completed` status, not `call-disconnected`. Duration, cost, recording and extracted data are populated only on `completed`.
- Test on real calls: https://www.bolna.ai/docs/production/test-before-calling-customers

=== 4. VOICE / LLM CHOICES (latency and expressiveness) ===

[ElevenLabs voice] (https://www.bolna.ai/docs/elevenlabs-voice)
- Recommended model: `eleven_v4_turbo` (about 100ms median, 74 languages). `eleven_flash_v2_5` is the lowest time-to-first-audio. `eleven_v3_conversational` is the most expressive. `eleven_turbo_v2_5` is deprecated by ElevenLabs but still works.
- v3 and v4 ignore `speed`, `style` and `similarity_boost`. `temperature` maps to stability presets: 0.0 creative, 0.5 natural, 1.0 robust. `clone_strength` (0-1) is v4 only.
- Config: `"synthesizer":{"provider":"elevenlabs","provider_config":{"voice":"Angelica","voice_id":"IkSv4tkouLJ6kYsQA7XD","model":"eleven_v4_turbo"},"stream":true,"buffer_size":250,"audio_format":"wav"}`.
- `buffer_size`: 100-150 is the fastest first word but can be choppy. 250 is the default. 400+ is smoothest. Choppy audio: use 350-400.
- Example voice IDs: Angelica `IkSv4tkouLJ6kYsQA7XD`, John `z9bdYNSNQZi0g3cHsgzF`, Anika (Indian customer care, female) `90ipbRoKi4CpHXvKVtl0`, Raju (Indian, male) `pzxut4zZz4GImZNlqQ3H`.
- Use the `voice_id`, not the name.
- Safe workflow: Save agent as a new version, test it, then click Make live (https://www.bolna.ai/docs/agent-setup/agent-versions).

[Deepgram TTS] (https://www.bolna.ai/docs/deepgram-voice): models `aura` and `aura-2`.

[Import voices] (https://www.bolna.ai/docs/import-voices): Languages tab -> Voice dropdown -> Add new voice -> pick the provider and paste the Voice ID. Private voices need your own key under Settings -> Integrations.

[DeepSeek] (https://www.bolna.ai/docs/deepseek)
- `deepseek-v4-flash` is recommended (1M context, 2,500 concurrent). `deepseek-v4-pro` allows 500 concurrent.
- `deepseek-chat` and `deepseek-reasoner` are deprecated as of July 24, 2026.
- Config: `"llm_agent":{"agent_type":"simple_llm_agent","agent_flow_type":"streaming","llm_config":{"provider":"deepseek","model":"deepseek-v4-flash","max_tokens":150,"temperature":0.2}}`.
- Voice settings of `max_tokens` 150 and `temperature` 0.2 are the recommended defaults.

[Google Gemini LLM] (https://www.bolna.ai/docs/gemini-llm)
- Provider is `"google"`. `gemini-2.5-flash` is the stable recommendation. Others: `gemini-3.7-flash`, `gemini-3.5-flash`, `gemini-3.1-pro`, `gemini-3.1-flash-lite`, `gemini-2.5-pro`, `gemini-2.5-flash-lite`.
- Gotcha: `gemini-3.7-flash` always thinks first, so it needs `max_tokens` of 400 or more. Otherwise replies are empty or cut off.
- Keep `agent_flow_type: "streaming"` for voice.

=== 5. GOTCHAS, PRICING, LIMITS ===

[What it costs] (https://www.bolna.ai/docs/get-started/what-it-costs) and [FAQ] (https://www.bolna.ai/docs/frequently-asked-questions)
- Value tier: $0.04/min, when the transcriber, LLM and voice are all Value models and you use no key of your own.
- Standard tier: $0.06/min, when at least one model is Standard.
- Anything off-list, or using your own key, bills on usage.
- Flat rates include the $0.02/min platform fee. They also include telephony for India calls on Bolna's Plivo and Vobiz numbers.
- Busy and no-answer calls are not charged. Billing is per pulse (30s example). Wallet is prepaid, and top-up bonuses start at $300 (10%).
- Cost levers: a `call_terminate` limit, and a tight prompt.
- Default is 10 concurrent calls for paid accounts. Enterprise raises that.
- Disallowed content (political, scam, NSFW and similar) makes an agent "restricted" and blocks saving.
- Fetch executions: `GET https://api.bolna.ai/v2/agent/{agent_id}/executions?page_size=50&page_number=1`. Max page size is 50, and the `has_more` flag drives pagination. Extracted fields come back under `extracted_data`.

[Getting help] (https://www.bolna.ai/docs/getting-help)
- Status page: https://status.bolna.ai. Support: support@bolna.ai. Dashboard support tickets exist under Support -> Support Tickets.
- Slack: https://www.bolna.ai/join-slack.

[Boilerplate pages, one-line mentions]
- Exotel setup (App Bazaar, Voicebot URLs `https://api.bolna.ai/exotel_callback` and `https://api.bolna.ai/inbound_call`, transfer URL `https://api.bolna.ai/exotel_connect_transfer`).
- Enterprise concurrency (`min_concurrency` and `max_concurrency` per sub-account).
- Data residency for India: needs Plivo, Azure OpenAI or Bedrock, and Bolna's own keys. Using your own keys routes to US servers.
- On-prem Docker images.
- AWS Marketplace tiers: $300 and $900 per month.
- Organization roles: Admin and Member.
- Sub-accounts.
- Not relevant to the hackathon.

=== QUICK HACKATHON TAKEAWAYS ===
1. Interruption and mind-change handling lives in four places: the transcriber, per-node interruption words, graph edge fallbacks, and silence repeat.
   - Transcriber: Deepgram `endpointing` (350-500 for pausers, 250 default) or Flux `eot_threshold` (0.7 default, 0.9 patient) and `eot_timeout_ms`.
   - Interruption words: agent-level "Number of words for interruption", with per-node override `number_of_words_for_interruption`. 0 disables interruption, for example on a disclaimer.
   - Edge fallbacks: stay-on-node plus broad fallback edges.
   - Silence: `repeat_after_silence_seconds` plus the `_silence_repeats` escalation edge.
2. Mind changes in a graph: give nodes edges back to earlier nodes. Overwrite `parameters` values so a retry replaces the earlier answer. Use `allowed_values` plus a description like "N/A if they ask to repeat or say something unrelated". Add a broader fallback edge. Keep conditions mutually exclusive.
3. Fastest iteration: use the graph editor's "Chat with agent" for text-level logic. Use the web widget or Web Call SDK with `transcript:"interim"` for in-browser voice calls with no phone. Use "Get call from agent" for a real call. Check the routing logs (confidence and reasoning) in Monitor -> Debugging -> Execution logs. Use Save as new version, test it, then Make live.
4. Demo features to show: event injection (`POST /v1/call/{run_id}/events`) driving a proactive reply, static nodes at about 50ms, silence escalation, `node_extracted_data`, live `interrupted:true` transcript lines, and decision-model routing confidence.
5. Gotchas:
   - Time-based expressions need `recipient_data.timezone`.
   - An Always edge preempts intent edges.
   - Re-save after changing static text.
   - Gemini 3.7 Flash needs `max_tokens` of 400 or more.
   - GPT-5 needs `temperature` 1.
   - ElevenLabs v3 and v4 ignore `speed`.
   - A router needs an unconditional catch-all.
   - The graph's response LLM sees only the last 50 messages.
   - Use `completed`, not `call-disconnected`, when reading call results.

COVERAGE: read lines 1-6525 of 6525