NOTES ON SLICE G (Bolna docs, troubleshooting / debugging / integrations / workflows / non-English prompts). Honest caveat: this slice has NO prompt templates and NO tool-calling or graph-agent internals. Its best value for the hackathon is (1) interruption/endpointing tuning, (2) the Debugging page as the "fix and re-run" demo, and (3) multilingual prompt tips.

=== 1. INTERRUPTIONS, TURN-TAKING, ENDPOINTING (page: "The agent interrupts or talks over the caller", https://www.bolna.ai/docs/troubleshooting/agent-interrupts-users). All settings are on the Engine tab (/docs/agent-setup/engine-tab).

Agent CUTS CALLER OFF mid-sentence (it thinks they finished):
- Raise Linear Delay to 400-500 ms. It exists to absorb mid-sentence pauses. Go higher for callers dictating numbers or addresses.
- Raise Endpointing (how long the agent waits after speech stops). 200-300 ms suits natural conversation. Below that it clips people.
- Move off the "Fast" response-rate preset to "Balanced" or "Custom". Fast trades conversational safety for speed.
- Test with a real caller who dictates a 12-digit number and a street address. Those expose aggressive endpointing.

Agent KEEPS TALKING when caller interrupts:
- Lower the interruption threshold. It is the NUMBER OF WORDS the caller must say before Bolna treats it as an interruption. High value makes the agent stubborn.
- Low threshold also catches background noise (a TV). Enable noise cancellation on the Call tab (/docs/agent-setup/call-tab) before lowering it further.
- Stopwords "stop", "wait", "hold on" ALWAYS pause the agent immediately, whatever the threshold.

Other tips on that page:
- Slow replies cause collisions. The caller starts a second sentence into the gap. Check /docs/concepts/latency and /docs/concepts/call-latencies.
- Long, list-heavy replies get interrupted more. Instruct the agent to answer in 1-2 sentences (/docs/prompting/introduction).
- Turn on "Generate precise transcript" on the Engine tab while debugging. The transcript then shows what the transcriber heard at the moment of collision (/docs/customizations/capturing-precise-transcripts).

Debugging-playbook version (page "Debugging playbooks", https://www.bolna.ai/docs/troubleshooting/debugging/playbooks):
- Many "Interrupted" markers on short User lines usually mean background noise or back-channel words ("hmm", "okay") cut the agent off. Raise the words-needed-to-interrupt value, or turn on noise cancellation.
- Agent replying before the caller finished means endpointing is too short.
- Check the values the call actually ran with under Engine in the Agent snapshot tab.

Agent snapshot, Engine card sections (page "Agent snapshot tab"): Response Latency, Transcription & Interruptions, User Online Detection, Final Call Message, Call Management, Memory.
- Defaults shown when unset: "Hangup on User Silence (in s)" = 20, "Total Call Timeout (in s)" = 90.
- Noise Cancellation is expressed "(in %)".
- "Keywords", "Context" and "Endpointing" apply to ALL languages on a multilingual agent.

SILENCE / DROPS (page "Calls fail to connect or drop early", /docs/troubleshooting/calls-fail-or-drop-early):
- Silence-based hangup: agent hangs up after a configured silence period. Raise it if callers are cut off while thinking (/docs/outbound/hangup-calls).
- `call_terminate` / "Total Call Timeout" caps call length. A short cap looks like a drop.
- Voicemail detection ends calls deliberately. Check the Call tab if real people get dropped.
- Statuses: balance-low, rescheduled (outside calling window, evaluated in the RECIPIENT's timezone), no-answer, busy, failed, error, stopped.
- A scheduled API call must be at least 2 minutes in the future and use a numeric UTC offset like +00:00. A "Z" suffix is rejected.

=== 2. MISHEARING NAMES / NUMBERS / CORRECTIONS (page "Agent mishears names, numbers or Indian language words", https://www.bolna.ai/docs/troubleshooting/agent-mishears-words)
- Mishearing is a transcription problem, not an LLM problem. Fix it on the Languages tab (/docs/agent-setup/audio-tab) before touching the prompt.
- First check the transcript in Call history. If the transcript is wrong, it is the transcriber. If the transcript is right but the agent acted wrong, it is the prompt.
- Keywords field format `word:boost_value`, e.g. `Bruce:100`. It works ONLY with Deepgram. Other providers ignore it.
- Per-language transcriber: Sarvam is tuned for Hindi/Tamil/Telugu. Deepgram is strong for low-latency English. A multilingual agent can use a different provider per language (/docs/customizations/multilingual-languages-support#per-language-configuration).
- Enable "Generate precise transcript" (Engine tab) and noise cancellation (Call tab).
- Digits and codes: have the prompt make the agent read digits back before acting, e.g. "I have 9 8 7 6, is that right?". For account numbers, OTPs and menu choices, offer DTMF keypad input (/docs/inbound/dtmf).
- Code-switching (Hindi plus English words) is normal and does NOT by itself trigger a language switch. See /docs/customizations/language-switching-behavior.

=== 3. DEBUGGING PAGE (the "listen, find where it went off track, fix, re-run" loop). Pages: runbook https://www.bolna.ai/docs/troubleshooting/debugging-runbook plus the sub-pages call-overview, summary-tab, transcript-tab, extraction-tab, execution-logs-tab, raw-payload-and-api, agent-snapshot-tab, playbooks.
Open it: platform.bolna.ai/debugging (Monitor -> Debugging), or the bug icon in Call history, or the direct link https://platform.bolna.ai/debugging/<execution_id>. The execution_id is returned by POST /call.

Five-minute triage:
1. Read Status, Hangup by and Termination reason.
2. Listen to the recording.
3. Read the Transcript against the audio (click a line to jump the recording).
4. Check latency in Execution logs.
5. Check tools, webhooks and extractions.
- "Change one thing at a time. After you fix the agent, place a test call and open it in Debugging to confirm" (/docs/production/test-before-calling-customers).

Transcript tab markers (very useful for a demo of interruptions):
- "Interrupted": on a User line, the caller started speaking while the agent was still talking. Read the Assistant line before it.
- "Not sent to agent": the caller's speech was transcribed but kept out of the LLM context. It repeated what was already sent, was too short to interrupt, or came before the welcome message finished.
- "Function Call: <tool>": a response-code badge. Red means error. A transfer shows as `transfer_call`.
- Event rows: "Hangup decided", "Hangup queued", "Participant disconnected".
- Variables card: "N/M passed". "Not provided" means the variable was sent empty, a classic cause of made-up details. A variable the prompt uses but the call never sent is not listed at all. "Copy variables" -> paste via "Import JSON" in the agent's Variables panel to replay a test call with the same values.

Execution logs: columns Time, Node (graph agents), Log data, Direction (request/response/error/warning), Component (transcriber, llm, synthesizer, function_call, graph_routing, llm_hangup), Provider, Latency. For llm, latency is time to first token. For synthesizer, it is time to first audio. llm response rows can show "Reasoning" and "Knowledge bases (N)". graph_routing rows show which node the agent moved to, whether an LLM or a fixed rule decided, and confidence. "Download logs" saves JSON.

Slow-reply playbook:
- llm slow: faster model, shorter prompt, or move long reference text to a knowledge base.
- synthesizer slow: faster voice model or a lower synthesizer buffer.
- If both are low but the pause is still long, endpointing is too long.
- A function_call row just before a slow reply means the tool is slow. Tell the agent to say something while it waits, e.g. "Let me check that for you".

Off-script / wrong answer playbook:
- Find the `llm` request row just before the wrong reply. That is exactly what the LLM saw.
- Check Variables for "Not provided".
- Check "Knowledge bases used" in Summary.
- Tighten the prompt for that situation, then re-test with the same variables.
- For graph agents, see https://www.bolna.ai/docs/graph-agent/debugging to see which node the agent was on and why it moved.

Tool failure table:
- 401/403: wrong auth.
- 404: wrong URL.
- 5xx: your endpoint errored.
- A "warning" row saying the tool timed out: endpoint too slow, so return a quick acknowledgement.
- Response 200 but the call shows Failed: your response body has an `error` field. Return `error` only on real failure.
- Tool never called: make the tool description say exactly when to use it.

Extraction tab:
- Each field shows Value, Confidence % (red if the model rated itself low) and a warning icon for format mismatch. Opening a field shows Reasoning, Allowed values and Prompt used. There is a call summary under "General".
- Skipped pills: "Caller didn't speak", "Start rule not met", etc.
- Overlapping option conditions make the choice unpredictable. Example: "not right now, call me next week" matched both "declines" and "callback". Fix: reword to "the user declines and does not ask to be contacted again".
- Test prompt changes on real transcripts first: /docs/prompting/testing-extractions.

Debug from code:
- `GET https://api.bolna.ai/executions/{id}/debug` (header `Authorization: Bearer <api_key>`). It returns the execution, transcript and logs. It also has per-turn latency, which the UI does not show. Optional `?include=execution,logs`.
- Bolna MCP: the assistant can call `get_execution_debug`.
- Skills: `debug-bolna-calls` follows the runbook and names the field to change. `test-agent` repeats test calls until the agent behaves (/docs/skills-reference, /docs/mcp-tool-list).
- Also: GET /executions/{id}, GET /executions/{id}/log (raw logs), GET /v2/agent/{agent_id}/executions.

Other debugging pages in this slice:
- Calls fail or drop early: statuses and termination reasons (see section 1).
- Call transfer failed: https://www.bolna.ai/docs/troubleshooting/call-transfer-failed
  - Tune the Description (Prompt) on the transfer tool, e.g. "Transfer when the caller asks for a human, a manager, or the sales team, or when they are angry."
  - Number must be E.164, e.g. +19876543210.
  - SIP-URI transfer works only on Plivo and SIP trunks.
  - Set a pre-tool message on the transfer tool (one per language). Otherwise callers hang up in the silence.
  - Pre-call webhook plus SIP headers carry the transfer reason.
  - `transfer_call_data.termination_reason` values include busy, declined, network_error. Trunk transfers time out after 30 s by default.
  - A prompt saying "always resolve it yourself" suppresses transfers.
- Choppy audio: https://www.bolna.ai/docs/troubleshooting/choppy-or-one-way-audio
  - Languages tab "Buffer Size" 150-250 is good for real-time. Lower starts sooner but breaks under jitter. Higher adds delay.
  - Try a turbo/low-latency voice model.
  - One-way audio is usually SIP/NAT/RTP or codec problems. SIP trunks use only PCMU/PCMA.
  - Trunk "Test outbound/inbound" echo test.
  - Ambient noise on the Call tab (Plivo, Vobiz, SIP) plays a background track on purpose. Set it to "None" to remove it.
- Webhook never arrived: https://www.bolna.ai/docs/troubleshooting/webhook-not-received
  - Whitelist IPs 13.203.39.153, 13.126.9.249, 13.202.133.53.
  - The URL must be a public POST endpoint, 2xx within 10 s. Bolna does NOT retry failed deliveries.
  - The URL lives in "Push all execution data to webhook" on the Extractions tab. You must click "Save agent".
  - At `call-disconnected`, duration, cost, recording_url and extracted_data are still EMPTY. Act on `completed`, which arrives a few seconds later.
  - Terminal statuses: completed, no-answer, busy, failed, canceled, stopped, error, balance-low.
  - Fallback: poll GET /executions/{id} every 5 s.
  - Webhook delivery data is kept for 14 days. See also Monitor -> Analytics -> "Webhook delivery" view.

=== 4. WORKFLOWS (state, branching, retries: stable-ish beta, https://www.bolna.ai/docs/workflows/introduction). NOTE: this is a multi-call orchestration layer ABOVE single voice agents. It is not in-call mind-change handling. For in-call state use graph agents, covered in another slice.
Node types:
- start, agent, extraction, api, callback, time (shown as "Wait" in the editor), retry, aisensy_whatsapp, end. The editor also has a "Condition" node.
- Limits: 200 nodes, 25 cases per node, 10 effects per case, 250 start fields, 512 KB definition.
Pages: /docs/workflows/nodes, /docs/workflows/conditions-and-variables, /docs/workflows/quickstart, /docs/workflows/using-the-editor.

Quickstart API flow (retry ladder: busy/no_answer retried 3x, 2 min apart):
- POST /workflows {name}
- PUT /workflows/{id}/draft {expected_revision, definition}
- POST /workflows/{id}/validate
- POST /workflows/{id}/publish
- POST /workflows/{id}/run {reference_id, mobile_number, name}. This places a REAL call. A repeat reference_id returns 409 duplicate_run.
- GET /workflow-executions/{id}

Agent node:
- Config: agent_id, recipient (default entry.mobile_number), timeout_s 3600 (range 60-86400), variables, version_split.
- Outputs call.status in {completed, busy, no_answer, failed, voicemail, cancelled, rejected, timeout, error}, plus call.duration_s, call.error (missing_recipient, unknown_agent, restricted_agent) and call.agent_version_id/name.
- Prompt variables are passed via config.variables, e.g. {"customer_name": {"value": {"var": "entry.name"}}}.

Extraction node: `agent_node_id`, `selected` fields. It must directly follow its agent node. It exposes extraction.* (e.g. extraction.call_score) for branching.

Expression language:
- Operands: var / const / op (+ - * /).
- cmp: == != > >= < <= in contains. String compare is case-insensitive unless "cs":true.
- Combinators: all/any/not (nesting up to 32), exists, always.
- First matching case wins. Otherwise on_no_match (node-level, then definition-level).
- Effects: `set_value` writes `state.<name>`. This is durable memory, never reset. `{"value":..., "type":"number"}` coerces. Unset state vars make comparisons false, so seed them on the start node.
- Namespaces: entry.*, call.* (overwritten per agent node), extraction.* (cleared on entering any agent node), response.*, callback.*, state.*, system.*, node.<id>.* (durable per-node history).
- Time variables: system.current_hour, current_weekday, timezone, current_timestamp, current_day_start. These are the same time variables an agent prompt gets (/docs/prompting/using-context#system-variables). A workflow reading local time must set defaults.timezone or a required `timezone`-typed start field. Example: stop calling after 7 PM -> `system.current_hour >= 19`.
- Pattern "carry previous call into next": copy extraction.call_summary into state.last_summary, then pass it as the prompt variable previous_call_summary.

Retry node: the only legal loop. `attempts` 1-10, each {"delay":{minutes:2}}. The target runs at most attempts+1 times. Other loops fail with `unbounded_cycle`.
Time node: delay up to 365 days, or `at` a timestamp. Use "type":"timestamp" when writing state for `at` (otherwise warning `numeric_at`).
End node: `label` (becomes termination_reason) and `outcome` success/failure/neutral.

API node: method, url, body, `response_map`, timeout 1-300 (default 30), rate_limit_per_second. A 4xx/5xx reaches your cases as response.status. response.error="transport" on DNS/timeout.

Callback node (pause until YOUR system POSTs, https://www.bolna.ai/docs/workflows/callback and /docs/workflows/callback-guide):
- URL: https://hooks.bolna.ai/callbacks/{slug}.
- Config: correlation.payload_path / correlation.matches (default entry.mobile_number), payload_map, require_signature, timeout_s (default 86400, range 60-2592000).
- Signature header: `X-Bolna-Signature: sha256=<hex HMAC-SHA256 of the raw body>`. The signing secret is used as a literal ASCII key.
- Status codes: 202 accepted (match matched/none), 400, 401, 404, 413 (>256 KB), 415, 429 (1000/min), 503.
- Early events are NOT buffered. A timeout branch is mandatory, or publish fails with `callback_timeout_unrouted`.
- Outputs callback.status = received | timeout, plus mapped values. Phone numbers normalise to +91 if no country code.
- Fetch the URL with GET /workflows/{id}/nodes/{node_id}/callback.

Campaigns (https://www.bolna.ai/docs/workflows/campaigns): up to 150,000 rows per upload. Lifecycle draft -> scheduled -> running (pausable) -> completed/aborted. Version is pinned at creation.
- Endpoints: POST /workflow-campaigns, GET .../entries/template, POST .../entries (CSV or JSON), POST /workflow-campaigns/{id}:start / :pause / :resume / :abort, GET .../report (termination_reasons + funnel), GET .../ab-tests.
- :start places real calls.

Execution webhook (https://www.bolna.ai/docs/workflows/execution-webhook):
- ONE POST per execution when it finishes (event `execution.terminal`) with a full `trail` of nodes.
- Set it via PATCH /workflows/{id} {"settings":{"webhook":{"url":..., "headers":{...}}}}. https only, port 443/8443, no redirects, no internal IPs.
- Test: POST /workflows/{id}/webhook:test. Resend: POST /workflow-executions/{id}/webhook:resend.
- Not retried automatically. 10 s timeout. status is completed/failed/cancelled/aborted. Read `outcome` for real success.

A/B testing agent versions in workflows (https://www.bolna.ai/docs/workflows/ab-testing):
- A node `config.version_split` = {sticky:true (default), arms:[{agent_version_id, weight 1-99, sum 100}]}. 2 or more arms. Needs at least 2 saved versions ("Save agent as a new version").
- Branch on `call.agent_version_name`.
- Campaign page card "A/B test: <node>" shows calls, completed %, avg call, and settled journeys with success/failure/neutral.
- API: GET /workflow-campaigns/{id}/ab-tests.
- Related: /docs/agents/ab-testing for per-call and batch splits (batch allows 2-4 arms).
- For a hackathon this is a neat "fix and re-run" comparison story: v1 vs a version with a tuned endpointing/prompt.

AiSensy WhatsApp node (https://www.bolna.ai/docs/workflows/aisensy-whatsapp): native WhatsApp send. Needs an AiSensy project API key plus project ID and a LAUNCHED API campaign. Template placeholders are positional "1","2",... contiguous. It is fire-and-forget (no delivery status). Link at platform.bolna.ai/auth/aisensy.

=== 5. POST-CALL INTEGRATIONS (low priority for the hackathon)
Pages: /docs/tutorials/introduction, make-com/*, n8n/*, zapier/overview, viasocket/*, google-sheets/automate-calls.
- Webhook payload fields you can map: `extracted_data` (extraction results), `context_details.recipient_data` (variables you passed in, e.g. name/email), `summary` (only if the agent's Call Summary toggle `call_summary_enabled` is ON, default OFF), `transcript`, `conversation_duration`, `status`, `id`/`execution_id`.
- Make.com: modules "Make an Outgoing Phone Call", "Make an API call", trigger "Watch end of Phone call" (webhook).
- n8n: community node `n8n-nodes-bolna` (Settings -> Community Nodes). It has a Bolna action node and a Bolna trigger node. The trigger OVERWRITES the agent's webhook_url, defaults to Trigger On Statuses = completed, and needs a public URL. Webhook alternative: use `{{ $json.body.extracted_data.address }}`, and swap the Test URL for the Production URL.
- Zapier: only the action "Make a phone call". viaSocket: actions only, no trigger.
- Google Sheets recipe: Apps Script. `triggerCall` = POST https://api.bolna.ai/call with {agent_id, recipient_phone_number}. `doPost` webhook handler updates rows by execution_id. Deploy as Web App (access "Anyone"), and paste the URL into the agent's Extractions tab "Webhook URL". Each code edit needs a NEW deployment. Trial accounts can only call VERIFIED numbers ("Get a call from agent" in Agent Studio, 6-digit SMS code). Free trial gives $5 credits.

=== 6. TELEPHONY (skim)
- Twilio: connect at Settings -> Integrations -> Telephony (Account SID + Auth Token). The API sets tools_config input/output provider "twilio". Inbound: paste the agent's inbound URL as the Twilio voice webhook with HTTP POST. On-prem docker image `bolnahq/twilio-app:1.0.0`.
- Vobiz: connect with Auth ID + Auth Token. `provider: "vobiz"`. India-friendly, cost-effective.
- Truecaller verification (https://www.bolna.ai/docs/truecaller-verification): business name and logo on outbound calls. Status flow REQUEST -> VERIFICATION PENDING -> ACTIVE (1-3 business days), logo PNG exactly 200x200. Billed per impression (INR 1.00 down to 0.36 on volume tiers; $50 top-up steps from the wallet). Delisting blocks the number from calls. Irrelevant for the hackathon.
- WhatsApp Business Calling (https://www.bolna.ai/docs/whatsapp): INBOUND only. A Bolna agent answers WhatsApp voice calls to your Business number. No telephony provider needed. Up to 10 concurrent calls. Connect via My Numbers -> Connect (Meta guided sign-up) or API (/api-reference/whatsapp/*: create_integration with waba_id/phone_number_id/business_token, then provision, then map_agent). Provider shows as `whatsapp`. The number must NOT be on the WhatsApp app. Meta messaging limit must be high enough (business verification). Agent inbound settings apply.

=== 7. PROMPTING IN NON-ENGLISH LANGUAGES (https://www.bolna.ai/docs/writing-prompts-in-non-english-languages). Directly useful for a Bengaluru crowd (Hindi/Kannada/Tamil/Telugu).
- Write prompts in NATIVE SCRIPT, not romanised. Use "कैसे हो?" not "Kaise ho?", and "¿Cómo estás?" not "Como estas?". This gives correct pronunciation and prevents misclassification as English.
- Multilingual agents: one primary language plus others, each with its own prompt tab. Mid-call switching is AUTOMATIC. Do NOT write switching instructions. A language not configured falls back to the primary language. Mechanism: /docs/customizations/language-switching-behavior.
- Best practices from that page:
  - Pre-write every spoken line in every language (greetings, confirmations, closings).
  - Explicitly forbid runtime translation. The single most effective line is: "Speak the variant written for the language the caller is using. Never translate one language's variant into another, and never read the English text instead."
  - Preserve code-mixing. Keep English loanwords in Latin script inside native text, e.g. "आपका order status check करने के लिए मुझे थोड़ा समय दीजिए।"
  - Set register, gender and politeness per language: polite plurals நீங்க / మీరు / ನೀವು, and feminine verb forms in Hindi for a female persona.
  - Spell alphanumerics (OTP, order ID) character by character IN ENGLISH.
  - Lock exact wording for critical lines (consent, compliance) and pair it with a low `temperature`.
  - Keep fixed lines (greetings, hand-ins) out of the LLM using a graph-agent static node with per-language messages (/docs/graph-agent/static-nodes).
- Test pronunciation with "Preview Voice" on the Languages tab.

=== 8. FASTEST BUILD/TEST/DEMO TAKEAWAYS FROM THIS SLICE
- Test loop: place a call, open it in the Debugging page (bug icon in Call history), listen, read Transcript markers (Interrupted / Not sent to agent), look at `llm` request rows and Latency, change ONE setting, save, re-call, confirm. Fully demoable on screen.
- Interruption knobs to pre-tune for an unrehearsed caller (Engine tab):
  - Linear delay 400-500 ms.
  - Endpointing 200-300 ms.
  - Response rate Balanced or Custom (not Fast).
  - Low interruption word threshold (e.g. 1-2 words).
  - Noise cancellation ON (Call tab).
  - Short 1-2 sentence replies.
  - Enable "Generate precise transcript" while debugging.
  - These numbers are the doc's recommendations. The slice gives no default threshold value.
- Prompt-side defenses that this slice explicitly supports: read digits back for confirmation, DTMF for numbers, keywords with Deepgram (`Bruce:100`), pre-tool messages so tool calls never leave dead air ("Let me check that for you"), and a transfer tool whose description names the triggers (human, manager, angry).
- Post-call demo candidates: extraction fields with confidence and reasoning, call summary (needs `call_summary_enabled`), the cost breakdown card, and A/B version comparison.
- Gotchas:
  - Keyword boosting is Deepgram only.
  - Webhooks are not retried. Act on `completed`, not `call-disconnected`.
  - A tool response body containing an `error` field marks the call Failed even on HTTP 200.
  - Trial accounts can only call verified numbers.
  - Workflow `run` and campaign `:start` place real calls.
  - The agent-snapshot view reflects the agent VERSION the call ran on (/docs/agent-setup/agent-versions).
  - Raising buffer size trades smoothness for delay.
- Newest-feature dating: workflows are marked "beta" (changelog /docs/changelog/august-2026). Example timestamps in the docs are Aug-Oct 2026. The A/B-testing, callback node, debugging-page and debug-bundle features appear to be the newest items, and none has an exact date in this slice.

COVERAGE: read lines 1-6047 of 6047