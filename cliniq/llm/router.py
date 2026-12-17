"""Route language-model calls across free providers, with honest provenance.

Every provider speaks the OpenAI chat-completions format:
* Google AI Studio (Gemma and Gemini models)  GEMINI_API_KEY
* Groq                                        GROQ_API_KEY
* OpenRouter (":free" models)                 OPENROUTER_API_KEY
* MedGemma 2 on our own llama.cpp server      MEDGEMMA_URL (+ optional MEDGEMMA_KEY)

A provider that returns 429 or fails is cooled down and the next one is tried.
Each reply records which provider and model produced it.
"""
import os
import re
import threading
import time

import httpx

GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai"
TIMEOUT = float(os.getenv("LLM_TIMEOUT", "60"))
# A CPU llama.cpp server writes ~5-10 tokens/s, so a brief can take a few minutes.
MEDGEMMA_TIMEOUT = float(os.getenv("MEDGEMMA_TIMEOUT", "420"))  # CPU: a full brief takes ~4 minutes
_cool = {}
_lock = threading.Lock()


class NoModel(RuntimeError):
    pass


# Free tiers count requests per day and reset at midnight Pacific time. We count every request we
# send and stop using a model once it reaches its cap (set below the published free limits), so
# the app falls through to a model with quota left instead of hitting 429s.
DAILY_CAP = {"gemini": 450, "gemma": 14000, "groq": 90, "openrouter": 45, "medgemma": 0}  # 0 = no cap
_memory_counts = {}
usage_get = lambda key: _memory_counts.get(key, 0)  # noqa: E731  (replaced by persistent storage in main.py)


def usage_add(key):
    _memory_counts[key] = _memory_counts.get(key, 0) + 1


def quota_day():
    from datetime import datetime
    from zoneinfo import ZoneInfo
    return datetime.now(ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")


def cap(family):
    return int(os.getenv(f"{family.upper()}_DAILY_LIMIT", DAILY_CAP.get(family, 0)))


def _models(env, default):
    return [m.strip() for m in os.getenv(env, default).split(",") if m.strip()]


def providers():
    """Ordered provider list. Each Google model is separate: it has its own quota and load."""
    out = []
    google = os.getenv("GEMINI_API_KEY")
    if google:
        for m in _models("GEMINI_MODELS", "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest"):
            out.append({"family": "gemini", "base": GEMINI_BASE, "key": google, "model": m})
        for m in _models("GEMMA_MODELS", "gemma-4-26b-a4b-it,gemma-4-31b-it"):
            out.append({"family": "gemma", "base": GEMINI_BASE, "key": google, "model": m})
    if os.getenv("GROQ_API_KEY"):
        out.append({"family": "groq", "base": "https://api.groq.com/openai/v1", "key": os.getenv("GROQ_API_KEY"),
                    "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")})
    if os.getenv("OPENROUTER_API_KEY"):
        out.append({"family": "openrouter", "base": "https://openrouter.ai/api/v1", "key": os.getenv("OPENROUTER_API_KEY"),
                    "model": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free")})
    if os.getenv("MEDGEMMA_URL"):
        out.append({"family": "medgemma", "base": os.getenv("MEDGEMMA_URL").rstrip("/"),
                    "key": os.getenv("MEDGEMMA_KEY", "none"), "model": os.getenv("MEDGEMMA_MODEL", "medgemma-2-e4b-it")})
    return out


CHAINS = {
    "extract": ["gemini", "gemma", "groq", "openrouter", "medgemma"],
    "summary": ["gemini", "gemma", "groq", "openrouter", "medgemma"],
    "chat": ["gemini", "gemma", "groq", "openrouter", "medgemma"],
    "brief": ["medgemma", "gemini", "gemma", "groq", "openrouter"],
    "vision": ["gemini", "gemma", "medgemma"],
    "medgemma": ["medgemma"],
}


def status():
    now, day = time.time(), quota_day()
    return [{"family": p["family"], "model": p["model"], "cooling": _cool.get(p["model"], 0) > now,
             "used_today": usage_get(f"model:{day}:{p['model']}"), "daily_cap": cap(p["family"]) or None} for p in providers()]


def chat(task, messages, max_tokens=900, temperature=0.2, json_mode=False, accept=None):
    """Return {"text", "provider", "model", "seconds"} from the first provider that answers.

    accept(text) -> bool lets the caller reject unusable output and move on to the next model.
    """
    table = providers()
    errors = []
    for family in CHAINS[task]:
        for p in (x for x in table if x["family"] == family):
            model = p["model"]
            if _cool.get(model, 0) > time.time():
                continue
            counter = f"model:{quota_day()}:{model}"
            if cap(family) and usage_get(counter) >= cap(family):
                errors.append(f"{model}: daily cap reached")
                continue
            body = {"model": model, "messages": messages, "max_tokens": max_tokens, "temperature": temperature}
            if json_mode and family in ("gemini", "groq", "openrouter"):
                body["response_format"] = {"type": "json_object"}
            if family == "gemini":
                body["reasoning_effort"] = os.getenv("GEMINI_REASONING", "low")
            if family == "gemma":
                # Gemma on AI Studio has no system role: fold it into the first user turn.
                body["messages"] = _fold_system(messages)
                # Its visible thinking counts against the token limit.
                body["max_tokens"] = max(max_tokens * 3, 3000)
            if family == "medgemma":
                # llama.cpp: keep MedGemma 2's thinking channel off so the reply is the answer only.
                body["chat_template_kwargs"] = {"enable_thinking": False}
            for attempt in range(2):
                started = time.time()
                usage_add(counter)
                try:
                    r = httpx.post(f"{p['base']}/chat/completions", json=body,
                                   timeout=MEDGEMMA_TIMEOUT if family == "medgemma" else TIMEOUT,
                                   headers={"Authorization": f"Bearer {p['key']}"})
                    if r.status_code == 503 and attempt == 0:
                        time.sleep(1.5)
                        continue
                    if r.status_code == 429:
                        _cooldown(model, 60)
                        raise RuntimeError("rate limited")
                    if r.status_code >= 400:
                        raise RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
                    text = strip_thinking(r.json()["choices"][0]["message"]["content"] or "")
                    if accept and not accept(text):
                        raise RuntimeError("unusable output")
                    return {"text": text, "provider": family, "model": model, "seconds": round(time.time() - started, 2)}
                except Exception as error:  # noqa: BLE001
                    if "rate limited" not in str(error):
                        _cooldown(model, 15)
                    errors.append(f"{model}: {str(error)[:160] or type(error).__name__}")
                    break
    raise NoModel("; ".join(errors) or "no language model configured")


THINKING = re.compile(r"<(thought|think|thinking)>.*?</\1>|<\|channel>.*?<channel\|>", re.DOTALL | re.IGNORECASE)


def strip_thinking(text):
    """Remove reasoning blocks some open models emit before their answer."""
    text = THINKING.sub("", text)
    for tag in ("</thought>", "</think>"):
        if tag in text:
            text = text.split(tag)[-1]
    return text.strip()


def _cooldown(name, seconds):
    with _lock:
        _cool[name] = time.time() + seconds


def _fold_system(messages):
    system = "\n".join(m["content"] for m in messages if m["role"] == "system" and isinstance(m["content"], str))
    rest = [dict(m) for m in messages if m["role"] != "system"]
    if system and rest and isinstance(rest[0]["content"], str):
        rest[0]["content"] = system + "\n\n" + rest[0]["content"]
    return rest
