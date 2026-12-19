# /// script
# requires-python = ">=3.12"
# dependencies = ["httpx>=0.27"]
# ///
"""Spikes 2+3: create two Hinglish test agents that differ only in speech-to-text.

  uv run spikes/create_test_agents.py     # writes agent ids to spikes/agents.json

No tools yet: the agent just repeats back the grocery list it heard, so we can judge
Hinglish recognition and interruptions on the iPhone.
"""
import json
import os
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
for line in (ROOT / ".env").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())
KEY = os.environ["BOLNA_API_KEY"]
OUT = Path(__file__).resolve().parent / "agents.json"

PROMPT = """# Identity
You are Didi, a warm, patient helper for Indian parents who are ordering groceries by voice.

# Speaking style
- Speak natural Hinglish. Write Hindi words in Devanagari and keep product and brand names in English letters, e.g. "ठीक है, Amul Gold milk एक litre."
- Never speak more than 2 short sentences at a time. Ask one question at a time.
- Read quantities as words. Never read lists with bullet points or numbers like "1.", just say them naturally.

# Task (test mode)
- Listen to the grocery list. After each request, briefly repeat back what you understood (item + quantity + brand if given), then ask "और कुछ?".
- If the caller corrects anything ("nahi, ek kilo", "woh wala nahi"), replace the old value, say only the corrected item back, and continue.
- If you did not understand an item, ask once with simple choices. Never guess a brand they did not say.
- If they interrupt you, stop and answer what they just said.
- Never add a size, pack or quantity the caller did not say (no "1 litre" unless they said it). If it matters, ask once.
- When they say that's all ("bas", "itna hi"), read the full final list back once and ask "सब ठीक है?". When they confirm, say a short warm goodbye. Do not keep the call going after that.
"""

HANGUP_PROMPT = """The conversation is complete only if ALL of these are true:
1. The assistant has read back the final grocery list and asked whether everything is correct.
2. The user then confirmed or said goodbye (e.g. "haan", "theek hai", "bas", "ho gaya", "thank you", "bye", "okay").
3. The last message in the transcript is from the user and it does not add, remove or change any item.
Also complete if the user clearly says they want to stop or end the call.
Otherwise the conversation is NOT complete."""

WELCOME = "नमस्ते! मैं Didi हूँ। बताइए, आज क्या-क्या मँगवाना है?"


def agent_body(name: str, transcriber: dict, prompt: str = PROMPT, api_tools: dict | None = None) -> dict:
    body = {
        "agent_config": {
            "agent_name": name,
            "agent_welcome_message": WELCOME,
            "tasks": [{
                "task_type": "conversation",
                "toolchain": {"execution": "sequential", "pipelines": [["transcriber", "llm", "synthesizer"]]},
                "tools_config": {
                    "llm_agent": {
                        "agent_type": "simple_llm_agent",
                        "agent_flow_type": "streaming",
                        "llm_config": {"provider": "openai", "model": "gpt-5.4-mini", "max_tokens": 200,
                                       "temperature": 1, "reasoning_effort": "none"},
                    },
                    "transcriber": transcriber,
                    "synthesizer": {
                        "provider": "sarvam",
                        "provider_config": {"voice": "Aparna (Customer)", "voice_id": "aparna_hi_customer",
                                            "model": "bulbul:v4-flash", "language": "hi", "speed": 1.0},
                        "stream": True,
                        "buffer_size": 150,
                    },
                    "input": {"provider": "plivo", "format": "wav"},
                    "output": {"provider": "plivo", "format": "wav"},
                },
                "task_config": {
                    "call_terminate": 300,
                    "hangup_after_silence": 20,
                    "number_of_words_for_interruption": 2,
                    "incremental_delay": 400,
                    "hangup_after_LLMCall": True,
                    "call_cancellation_prompt": HANGUP_PROMPT,
                    "call_hangup_message": "ठीक है, धन्यवाद! आपका दिन शुभ हो।",
                    "interruptible_hangup_message": True,
                    "noise_cancellation_level": 85,
                    "discard_pre_welcome_utterance": True,
                    "check_user_online_message": "हैलो, क्या आप मुझे सुन पा रहे हैं?",
                },
            }],
        },
        "agent_prompts": {"task_1": {"system_prompt": prompt}},
    }
    if api_tools:
        body["agent_config"]["tasks"][0]["tools_config"]["api_tools"] = api_tools
    return body


KEYWORDS = "Amul, Aashirvaad, Tata, Fortune, Maggi, Parle, Britannia, Mother Dairy, Haldiram, atta, doodh, pyaaz, tamatar, aloo, dahi, paneer, chawal, dal"
CONTEXT = "An Indian parent reads out a grocery list in Hinglish: Hindi mixed with English brand and product names, with quantities like ek kilo, do packet, aadha litre, and frequent corrections."

VARIANTS = {
    "sarvam": {"provider": "sarvam", "model": "saaras:v4", "language": "hi", "stream": True,
               "endpointing": 500, "keywords": KEYWORDS, "context": CONTEXT},
    "soniox": {"provider": "soniox", "model": "stt-rt-v6", "language": os.environ.get("SONIOX_LANG", "hi"),
               "stream": True, "keywords": KEYWORDS, "context": CONTEXT},
}

TOOL_PROMPT = PROMPT.split("# Task (test mode)")[0] + """# Task (test mode: search only, nothing is ordered)
- For every item the caller names, call find_item with a short search query in English or Roman Hinglish letters (e.g. "amul milk", "pyaaz", "aashirvaad atta"), never in Devanagari.
- Then say at most 2 options from the result: name, pack and price in rupees, spoken naturally (e.g. "Amul Gold एक litre, 76 रुपये"). Ask which one they want.
- Only state names, packs and prices that came back from find_item. Never invent them.
- If found is false, say you could not find it and ask for another name or brand.
- If the caller corrects an item or quantity, use the new value and search again only if the item itself changed.
- Nothing is added to a cart in this test. Never say anything was ordered or added to the cart. Just note their choice and ask "और कुछ?".
- When they say that's all, read back their chosen items with quantities, ask "सब ठीक है?", and after they confirm, say a short warm goodbye.
"""


def tool_api(base: str) -> dict:
    return {
        "tools": [{
            "key": "custom_task",
            "name": "find_item",
            "description": "Search Swiggy Instamart for a grocery item the caller wants and get in-stock options with pack size and price. Call it every time the caller names a new item.",
            "parameters": {"type": "object", "required": ["query"], "properties": {
                "query": {"type": "string", "description": "Short product search in English or Roman Hinglish letters, with brand if said, e.g. 'amul milk', 'pyaaz', 'aashirvaad atta'"}}},
            "pre_call_message": "एक सेकंड, देखती हूँ।",
        }],
        "tools_params": {"find_item": {
            "url": f"{base}/tools/find_item", "method": "POST",
            "param": {"query": "%(query)s"},
            "headers": {"Authorization": f"Bearer {os.environ['TOOL_SECRET']}", "ngrok-skip-browser-warning": "1"},
        }},
    }


VARIANTS["tool"] = VARIANTS["soniox"]
saved = json.loads(OUT.read_text()) if OUT.exists() else {}
for key, transcriber in VARIANTS.items():
    if key == "tool":
        base = os.environ.get("PUBLIC_URL") or httpx.get("http://localhost:4040/api/tunnels").json()["tunnels"][0]["public_url"]
        body = agent_body("Didi test (Swiggy search tool)", VARIANTS["soniox"], TOOL_PROMPT, tool_api(base))
    else:
        body = agent_body(f"Didi test ({key} STT)", transcriber)
    if key in saved:
        r = httpx.put(f"https://api.bolna.ai/v2/agent/{saved[key]}", headers={"Authorization": f"Bearer {KEY}"},
                      json=body, timeout=30)
        print(f"{key}: update -> HTTP {r.status_code} {'' if r.status_code < 300 else r.text[:400]}")
        continue
    r = httpx.post("https://api.bolna.ai/v2/agent", headers={"Authorization": f"Bearer {KEY}"},
                   json=body, timeout=30)
    if r.status_code >= 300:
        print(f"{key}: FAILED HTTP {r.status_code}: {r.text[:600]}")
        continue
    saved[key] = r.json()["agent_id"]
    print(f"{key}: created {saved[key]}")
OUT.write_text(json.dumps(saved, indent=2))
sys.exit(0 if len(saved) == len(VARIANTS) else 1)
