NOTES FROM C2.md (Bolna docs slice: custom TTS, ASR keywords, language switching, blocking callers, precise transcripts, fallbacks, Indian-language agents, caller ID, multilingual config, pronunciation, supported languages). I read every line, 1-4885. Only a few pages bear directly on interruptions; most of the slice is language and provider setup. Where the docs don't cover something, I say so.

=== 1. INTERRUPTIONS, BARGE-IN, TURN-TAKING, SILENCE (most relevant to the challenge) ===

PAGE "Capturing precise transcripts in Bolna voice AI" (https://www.bolna.ai/docs/customizations/capturing-precise-transcripts)
- Enabled by default for all agents, no config needed. It is described as "precise transcript generation".
- When a caller interrupts mid-sentence, Bolna keeps only the part of the agent's reply that was actually spoken before the interruption. It drops the rest of the LLM's unspoken text from the transcript and from the context sent to later turns.
- It works in three steps: detect the user speaking while the agent is speaking; compute whether the user input should override the agent's response; rebuild the transcript so everything after the interruption point is cut.
- The docs' example: the Assistant's "I'm here to support you regarding your recent order from Wayne Enterprises. How can I assist you?" is stored only as "...regarding your recent order" if the caller cut in there.
- Why it matters for the demo: after a barge-in or a changed mind, the LLM does not believe it already said the cut-off part. That makes recovery cleaner, and transcripts, summaries and analytics reflect what was really heard. In the demo, show the transcript trimmed at the interruption point.
- Page text: "Bolna AI's interruption handling feature ensures that conversation transcripts reflect actual user intent rather than an unfiltered log of AI responses."
- Gotcha: this page documents NO tunable interruption settings (no threshold, no min-words). Interruption and endpointing knobs live elsewhere (see the transcriber fields below).

TRANSCRIBER / ENDPOINTING KEYS seen in this slice (the only turn-taking knobs shown here):
- `tools_config.transcriber.endpointing` is in ms. The Indian-language examples use 500 with Sarvam saaras:v4. The Urdu example uses 150 with AssemblyAI. This is the silence wait before Bolna treats the caller's turn as finished. Lower is snappier but cuts people off. Higher is safer for callers who pause or change their minds mid-sentence.
- `transcriber.stream: true`.
- Synthesizer: `stream: true`, `buffer_size` (150 in the Sarvam examples, 400 in the Soniox Urdu example). The Advanced settings panel under the voice shows "Buffer Size".
- `task_config`: `{ "call_terminate": 90, "hangup_after_silence": 10 }` (seconds). This is the silence-hangup setting. The examples use call_terminate 90 and hangup_after_silence 10. Per the "Auto-detect and switch languages" page, a separate user-online check ("Are you still there?") runs under Engine -> User Online Detection, with an "Invoke message after" slider.

SILENCE / "ARE YOU STILL THERE?" (page "Auto-detect and switch languages in Bolna voice AI", https://www.bolna.ai/docs/customizations/auto-switch-multilingual-messages)
- Dashboard path: Engine tab -> User Online Detection, where you click a language chip to add a per-language variant. Per-language JSON: `"check_user_online_message": {"en": "Hey, are you still there?", "hi": "...", "ta": "...", "bn": "..."}`.
- Final Call Message (Engine tab) JSON key: `"call_hangup_message": {"en": "Thank you for calling. Goodbye!", "hi": "..."}`.
- Tool wait message: in the Tools tab, under Add a Custom Tool -> "Write manually", make `pre_call_message` an object keyed by language: `{"en": "Just give me a moment, I'll be back with you.", "hi": "..."}`. This is the filler the agent speaks while an API call is running, which is useful when a caller changes their mind and a tool must re-run.
- Fallback order for these messages: the detected language, then `en`, then the first configured language. The docs' tip is to always set an `en` variant.
- These system messages follow the agent's current language, with no separate detection pass.

LANGUAGE SWITCHING AS A "CALLER CHANGES THEIR MIND" SCENARIO (page "How language switching works", https://www.bolna.ai/docs/customizations/language-switching-behavior)
- Multilingual agents run two listeners: a main recognizer locked to the current language and a background detector. At the end of each caller turn, Bolna compares them.
- It SWITCHES when: the caller says a full sentence in another configured language; asks for a language by name ("Can you speak in Tamil?"); repeats a language name ("Hindi... Hindi"); keeps answering in another language for 2+ turns (this is also how a caller corrects a wrong switch); or says they can't understand while speaking another language.
- It STAYS PUT for: 1-2 borrowed words (code-mixing); bare greetings or acknowledgments ("okay", "hello", "haan", "thanks"); read-out numbers, OTPs, IDs or phone numbers; unconfigured languages; and short fragments.
- After a switch there is a pause of a few hundred ms, only on the turn where the language changes. The agent then commits to the new language until the caller clearly moves again.
- Docs advice: do NOT write language-switching instructions in the prompt, because the system handles switching itself.
- Config key `language_switch_trigger`: `"requested_or_auto_detected"` (default), `"caller_requested"` (explicit asks only), or `"locked"` (never switches, stays in the starting language, and the background detector is off).
- Test advice from the docs: try a full sentence in the 2nd language (should switch), a sentence with one English word dropped in (should not), and a number read-out (should not).
- If a caller says something the current recognizer can't decode and then pauses, the background detector still evaluates it, so the call doesn't hang in the wrong language.
- Auto-detection covers 11 languages: en, hi, ta, te, kn, ml, mr, bn, gu, pa, ur. Hindi/Marathi/Urdu and Tamil/Telugu/Kannada/Malayalam are judged from whole-sentence grammar and need a clearer signal.

=== 2. ASR BIASING FOR UNEXPECTED / MISHEARD ANSWERS ===

PAGE "Improve transcription accuracy with keywords and context" (https://www.bolna.ai/docs/customizations/asr-keywords-and-context)
- Two optional fields in `tools_config.transcriber`: `keywords` (comma-separated terms) and `context` (a sentence or two describing the call).
- Quick config from the docs:
  `"transcriber": {"provider":"assembly","model":"universal-3-6-pro","language":"en","keywords":"Bolna, Plivo, Exotel, Twilio","context":"Inbound support line for a voice AI platform. Callers ask about telephony setup, call routing and billing."}`
- Without biasing, "Plivo and Exotel setup on Bolna" came out as "clivo and exodel setup on valna". ASR errors flow into the prompt, extractions and webhooks.
- Keyword tips: 20-50 terms that actually get misheard; start with 10-20 seen in real transcripts; use the words callers say, not the words you write; no common words; spell them as you want them to appear; multi-word phrases are OK.
- Weights `term:number` (e.g. `Bolna:5, account number:2`) work only on Deepgram nova-2 family and Smallest. Elsewhere Bolna strips `:number`. `3:30 pm` is left alone.
- Context tips: describe the situation, not instructions ("Callers ask about returns" helps; "always transcribe accurately" does nothing). Mention the shape of what callers say, such as order numbers, postcodes and dates, and keep it short.
- Provider support table (keywords / weights / context / limits):
  - AssemblyAI: yes / no / yes / 100 terms, context 1,750 chars.
  - Deepgram: yes / nova-2 only / no / ~500 tokens. nova-3 and Flux use keyterm prompting with plain terms.
  - Soniox: yes / no / yes / context ~10,000 chars.
  - Sarvam: saaras:v4 only / no / yes / 50 terms of 64 chars each.
  - Azure: yes / no / no / 2,000 phrases.
  - Smallest: yes / yes / no / 100 terms.
  - ElevenLabs: yes / no / no / 50 terms.
  - Gladia: yes / no / no.
- Exceeding a limit is rejected at agent save. Biasing raises the odds but does not guarantee a correct transcript. Multilingual agents inherit keywords and context from the base transcriber for all languages.
- Sarvam gotcha: it transcribes English words in the script of the call language, so "PhonePe" can come back in Devanagari.

PAGE "Dynamically identify incoming callers" (https://www.bolna.ai/docs/customizations/identify-incoming-callers) -- context injection
- Dashboard path: Calling tab -> Inbound Calling -> "Database for inbound phone numbers". Choose an inbound number first, then "Select data source".
- Options: Internal API, CSV upload, or a public Google Sheet. The CSV and Sheet need a `contact_number` column in E.164 plus any other columns.
- Internal API: a GET endpoint with Bearer auth. Bolna sends `contact_number`, `agent_id` and `execution_id` as query params. It must respond within 3 seconds, or the variables stay empty.
- Each top-level key of the returned JSON becomes a prompt variable `{{key}}`. Nested values use dotted paths such as `{{account.balance}}` or `{{orders.0.status}}`. Paths must start at a top-level response key.
- A returned `agent_language` field picks the starting language on multilingual agents.
- Demo idea: an inbound call where the agent already knows the caller's name and order status via a tiny GET endpoint or Google Sheet.

PAGE "Block incoming callers by number or prefix" (https://www.bolna.ai/docs/customizations/block-incoming-callers)
- Combine caller identification with the toggle "Allow incoming phone calls only from the chosen database". Your API returns `{}` for blocked numbers and Bolna rejects the call before the agent answers (no usage billed).
- A timeout (3s) also counts as "no data", so the call is rejected when the toggle is on.
- Allowed callers must get a non-empty JSON, even `{"allowed": true}` or `{"known": false}`.
- Low priority for the hackathon.

=== 3. PROMPTING ADVICE AND PROMPT SNIPPETS ===
This slice has no generic agent-prompt template. The prompting guidance is for non-English agents, drawn from the Hindi page and the per-language pages (Hindi page: https://www.bolna.ai/docs/customizations/hindi-voice-agent):
- Write in native script (Devanagari for Hindi, etc.), not romanized text: "नमस्ते! आप कैसे हैं?" rather than "Namaste! Aap kaise ho?". It gives better pronunciation and stops the text being treated as English.
- Keep common English loanwords in Latin script, e.g. "आपका order status check करने के लिए मुझे थोड़ा समय दीजिए।".
- Set gender and politeness explicitly by naming verb forms. For Tamil, Telugu and Kannada, ask for the polite plural (நீங்க / మీరు / ನೀವು). A generic "be polite" does not work reliably.
- Read alphanumerics (OTP, order ID) character by character, in English.
- Leave language switching out of the prompt.
- Multilingual best practices (page "Set up multilingual voice AI agents", https://www.bolna.ai/docs/customizations/multilingual-languages-support): give each language a distinct native voice; set the switch trigger deliberately; consider a graph agent for multi-stage multilingual flows (flow and routing stay identical, only the spoken line per node changes). For scripted per-language lines, keep `temperature` low so the model doesn't paraphrase away from the exact wording.
- Per-language `system_prompt`, `handoff_message` ("Hand-in message" in the dashboard), `agent_name` and `welcome_message` are supported in `multilingual_config.languages.<code>`. Welcome messages support variables, e.g. "नमस्ते {{name}}, मैं राज बोल रहा हूँ।".
- Minimal prompt in the docs' sample configs: "आप एक सहायक सपोर्ट एजेंट हैं। संक्षेप में उत्तर दें।" ("Be brief"). The English equivalent in these sample configs is a very short "helpful support agent, answer concisely".
- Sample LLM config in the docs: `{"provider":"openai","model":"gpt-4.1-mini","max_tokens":150,"temperature":0.2}`, with `agent_type: "simple_llm_agent"` and `agent_flow_type: "streaming"`. The short `max_tokens` keeps replies brief, which helps interruptions land sooner.

=== 4. PRONUNCIATION (polish for a demo) ===
PAGE "Control how your agent pronounces words" (https://www.bolna.ai/docs/customizations/pronunciation)
- Works only on ElevenLabs (all models) and Cartesia `sonic-3`, `sonic-3.5` and `sonic-3.6`. On other providers the Pronunciation section is hidden and API lists are ignored.
- Dashboard: Languages tab -> "Settings for" language strip -> Pronunciation section under Voice -> add a word and how it sounds -> Add word -> Save. It takes a few seconds to apply. Hover a row and click play to hear it before saving. You can import CSV or JSON.
- API: `synthesizer.pronunciation_rules: [{"word":"HDFC","say_as":"H D F C bank"}, {"word":"Pune","say_as":"Poona"}]`. On multilingual agents the list goes per language under `multilingual_config.languages.<code>.synthesizer`.
- Limits: 100 words per agent across all languages; the word is up to 50 chars and the pronunciation up to 100; matching is case-insensitive; phrases are OK.
- Tip: spell letters with spaces ("H D F C"). A rule only applies if the agent's text contains the word exactly as written, so tell the prompt to keep numbers and brand names as written (a rule for "56" won't hit "fifty-six").
- Status check: `GET /v2/agent/{agent_id}/pronunciation-dictionary-status` returns `active`, `pending`, `failed` or `null`. PATCH `/v2/agent/{agent_id}` with `agent_config.synthesizer.pronunciation_rules` replaces the list, and `[]` clears it.
- It applies to the welcome message, replies, static messages and hand-in messages.

=== 5. FAST BUILD AND TEST ===
- Create an agent over the API: `curl https://api.bolna.ai/v2/agent -H "Authorization: Bearer $BOLNA_API_KEY" -H "Content-Type: application/json" -d @agent.json`. The response gives the `agent_id`.
- Place a test call: `POST /call` (https://api.bolna.ai/call) with `agent_id`, `recipient_phone_number` and optionally `user_data` (variables) and `agent_data.language`. Check the transcript with `GET /executions/{id}`.
- Full ready-to-paste agent.json skeletons are in the Hindi page (https://www.bolna.ai/docs/customizations/hindi-voice-agent) and the per-language pages. The body has `agent_config` (`agent_name`, `agent_welcome_message`, `tasks[]` with `task_type: "conversation"`, `toolchain: {"execution":"sequential","pipelines":[["transcriber","llm","synthesizer"]]}`, `tools_config`, `task_config`) and `agent_prompts: {"task_1": {"system_prompt": "..."}}`. Input and output telephony: `{"provider":"plivo","format":"wav"}`.
- Create-time validation catches an unsupported transcriber model plus language pair: `400 Provided language: <language> is not available for the model: <model>`. Use plain codes (`hi`, not `hi-IN`).
- The docs repeatedly recommend a web call (not a phone call) to test new params before live traffic (custom TTS page). The Languages tab has play-to-preview for voices.
- English-friendly provider picks seen in this slice: transcriber Deepgram nova-3 (language `en`) or AssemblyAI `universal-3-6-pro`; voice ElevenLabs `eleven_v4_turbo` or Cartesia `sonic-3.6` (the examples are mostly Indian-language). Verify voice ids with List voices (`/docs/api-reference/voice/get_all`).
- Call data for a demo: `GET /executions/{execution_id}` returns `usage_breakdown`, including `agent_language: {"requested":"HI","applied":"hi"}` and `fallback_usage`. Bolna's call timeline shows speech start, first-audio and end per reply (custom TTS page).

=== 6. RELIABILITY: FALLBACK MODELS ===
PAGE "Fallback Models" (https://www.bolna.ai/docs/customizations/fallback-models)
- API only (not in the dashboard yet). Each of the transcriber, synthesizer and `llm_agent.llm_config` takes a `fallbacks` list, tried in order.
- Example from the docs:
  - Transcriber: deepgram nova-3 with fallback `{"provider":"sarvam","model":"saaras:v3"}`.
  - Synthesizer: elevenlabs `eleven_v4_turbo` with fallback cartesia `sonic-3`.
  - LLM: openai `gpt-4.1-mini` with fallback `{"provider":"azure","model":"azure/gpt-4.1-mini"}`.
- Behavior:
  - LLM: if a reply fails before any of it is spoken, the turn re-runs on the next model. Network and server errors that return within 1.5s get one retry on the same model first; 429 and auth errors move on immediately. A reply the caller has started hearing is never re-run.
  - STT: one reconnect, then fall back.
  - TTS: the fallback voice speaks the interrupted reply from its start.
  - Once switched, the call stays on the fallback for the rest of the call.
- LLM fallback providers allowed: openai, azure, bedrock, sarvam, custom, or Bolna-hosted. Custom TTS cannot be a fallback voice. A fallback entry cannot have its own fallbacks.
- Each fallback shows in `usage_breakdown.fallback_usage` with `reason` (e.g. `http_429`).
- Worth setting as a cheap safety net during a live demo, if there is time.

=== 7. CUSTOM TTS (skip unless you self-host) ===
PAGE "Custom TTS for Bolna voice agents" (https://www.bolna.ai/docs/custom-tts)
- You can point Bolna at any OpenAI-speech-API-compatible server: `POST {base_url}/audio/speech`, MP3 returned in full, Bearer auth, public URL, 20s timeout. Config: `"synthesizer":{"provider":"custom","provider_config":{"voice":"vivian","model":"custom","extra_body":{"speed":1.2,"language":"English","instructions":"Speak calmly and warmly."}}}`. Register it first under Settings -> Integrations -> TTS -> Custom TTS, or via `POST https://api.bolna.ai/user/tts/custom`.
- Gotchas: it is not multilingual-compatible, there is no streaming so latency is higher, a cold server causes silence, a rejected param kills the call, and Bolna does not bill for it. "Interruptions: callers can interrupt the agent, as with any provider."
- Hosted providers are better for lowest time-to-first-audio.

=== 8. MULTILINGUAL CONFIG REFERENCE (if the demo shows language switching) ===
PAGE "Multilingual config reference" (https://www.bolna.ai/docs/customizations/multilingual-config-reference)
- `tools_config.multilingual_config`: `enabled` (must be true), `active_language` (default "en", must be a key in `languages`), `languages` (min 2 entries; each has `synthesizer` required, and optional `transcriber`, `system_prompt`, `handoff_message`, `agent_name`, `welcome_message`), `language_switch_trigger`.
- Failing validation returns "Invalid multilingual config".
- A per-language transcriber merges onto the base. If the synthesizer provider differs, it replaces the base entirely.
- Start a call in a given language: `"agent_data": {"language": "hi"}` on `/call`, or `user_data.agent_language`, or a batch CSV column `agent_language`, or inbound caller data. `agent_data.language` wins over `agent_language`. Sending both with different values gives a 400. `agent_data.voice_id` plus a language gives a 400.
- The same page (https://www.bolna.ai/docs/customizations/start-call-in-language) says callbacks the agent books start in the original call's language. A blank or unknown language in the inbound/workflow paths silently falls back to the default.
- Fast English+Hindi demo shape: `languages: {"en": {...elevenlabs...}, "hi": {"transcriber":{"language":"hi"},"synthesizer":{"provider":"sarvam","provider_config":{"voice_id":"suhani","model":"bulbul:v3"}}}}`.

=== 9. INDIAN-LANGUAGE AGENT CHEAT SHEET ===
Pages: https://www.bolna.ai/docs/customizations/hindi-voice-agent, plus /docs/customizations/languages/{bengali,gujarati,kannada,malayalam,marathi,odia,punjabi,tamil,telugu,urdu,overview}. They are near-identical templates.
- Default pick: transcriber `sarvam` / `saaras:v4` (the recommended model, and the only Sarvam model that reads `keywords`), plus voice `sarvam` / `bulbul:v4-flash` or `bulbul:v3` with `language` set.
- `bulbul:v4-flash` has 129 Hindi voices, including code-mixed ones with `_enhi_` in the id. Example Hindi voice: `{"voice":"Aparna (Customer)","voice_id":"aparna_hi_customer","model":"bulbul:v4-flash","language":"hi","speed":1.0}`.
- `bulbul:v3` has 16 voices that work in all languages (e.g. voice_id `priya`, or `suhani` for Hindi). Voice IDs do not carry across Bulbul generations: a mismatch returns `400 Provided voice: <voice> is not available for the provider: sarvam`.
- On v4-flash, spoken language follows the script of the text, not `language`.
- Malayalam and Odia have no v4-flash voices, so use `bulbul:v3`. Urdu: Sarvam is not accepted through Bolna, so use AssemblyAI `universal-3-6-pro` plus Soniox `tts-rt-v2`. Marathi on AssemblyAI needs `universal-3-6-pro`.
- Odia code is `od` everywhere except Maya, which takes `or`. Assamese `as` has STT only (Sarvam) and no TTS.
- Hinglish: Sarvam, Soniox, AssemblyAI and Gladia transcribe code-mixed speech, and Kalpa Labs (`kalpa` / `kalpa-tts-1`) speaks Hinglish. Other Hindi voices: Maya `Maya 2 Native` (Ananya, Arjun), Soniox `tts-rt-v2`, Navana, Cartesia `sonic-3.6`, ElevenLabs `eleven_v4_turbo` / `eleven_v3_conversational` (74 languages).
- Other Hindi transcribers: Soniox `stt-rt-v6`, Gemini `gemini-3.5-transcribe-live`, Deepgram nova-3 or nova-2 (`hi`), Smallest `pulse`, OpenAI `gpt-realtime-whisper`, Gladia `solaria-1`.
- Full language list with codes (page https://www.bolna.ai/docs/customizations/supported-languages): en, hi, bn, as, fr, gu, id, kn, ms, ml, mr, od, pa, es, ta, te, ur, nl, zh (Mandarin only).
- India phone numbers: buy through Plivo or Vobiz in the dashboard. 140/160-series numbers need TRAI/DLT. SIP trunks are available. This is boilerplate.

=== 10. GOTCHAS, DEPRECATIONS, NEWEST ===
- Newest model names seen: AssemblyAI `universal-3-6-pro` (32 languages) and `universal-3-5-pro`; ElevenLabs `eleven_v4_turbo` and `eleven_v3_conversational` (Sept and Aug 2026 changelogs); Cartesia `sonic-3.6`; Sarvam `saaras:v4` and `bulbul:v4-flash`; Gemini `gemini-3.5-transcribe-live`; Soniox `stt-rt-v6` and `tts-rt-v2`. The docs are dated through about September 2026.
- Legacy SIP trunks are "deprecated". Custom `X-` headers on SIP trunks can map to variables such as `agent_language`.
- Fallbacks are API-only. Custom TTS is not supported for multilingual agents.
- The docs point to a graph agent (https://www.bolna.ai/docs/graph-agent/introduction), a Single Prompt view (Beta) and a workflows feature, but their details are NOT in this slice (other chunks cover them).
- `agent_welcome_message` is spoken at call start. A per-language `welcome_message` can use variables like `{{name}}`.
- Pre-call and filler messages per tool: set `pre_call_message` per language in the Tools tab.

=== NOT COVERED IN THIS SLICE (check other chunks) ===
Barge-in sensitivity and interruption thresholds, the prompt-writing guide, tool/function-call schema details, graph agent mechanics, extractions and summaries, the debugging/call-log page, the CLI/MCP, auto-build, templates, and web-call SDK details. This slice only points at the web-call SDK (/docs/developer-resources/sdks/web-call) and the Create Agent API reference (/docs/api-reference/agent/v2/create).

COVERAGE: read lines 1-4885 of 4885