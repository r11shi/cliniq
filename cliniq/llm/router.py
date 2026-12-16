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
import threading
import time

import httpx

GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai"
TIMEOUT = float(os.getenv("LLM_TIMEOUT", "60"))
_cool = {}
_lock = threading.Lock()
_discovered = {}


class NoModel(RuntimeError):
    pass


def _gemini_models():
    """Pick the best available free models from the key's model list (cached)."""
    if "gemini" in _discovered:
        return _discovered["gemini"]
    key = os.getenv("GEMINI_API_KEY")
    fixed = {"fast": os.getenv("GEMINI_FAST_MODEL"), "smart": os.getenv("GEMINI_SMART_MODEL")}
    names = []
    if key and not all(fixed.values()):
        try:
            r = httpx.get("https://generativelanguage.googleapis.com/v1beta/models",
                          params={"key": key, "pageSize": 1000}, timeout=20)
            r.raise_for_status()
            names = [m["name"].split("/", 1)[1] for m in r.json().get("models", [])
                     if "generateContent" in m.get("supportedGenerationMethods", [])]
        except Exception:  # noqa: BLE001
            names = []

    def newest(pred):
        options = sorted((n for n in names if pred(n)), reverse=True)
        return options[0] if options else None

    found = {
        "fast": fixed["fast"] or newest(lambda n: n.startswith("gemma-") and n.endswith("-it")
                                       and not any(s in n for s in ("1b", "e2b", "embed"))),
        "smart": fixed["smart"] or newest(lambda n: "flash-lite" in n and "preview" not in n
                                         and "tts" not in n and "image" not in n),
    }
    _discovered["gemini"] = found
    return found


def providers():
    """Ordered provider table: name -> (base_url, key, model)."""
    table = {}
    if os.getenv("GEMINI_API_KEY"):
        models = _gemini_models()
        if models["fast"]:
            table["gemma"] = (GEMINI_BASE, os.getenv("GEMINI_API_KEY"), models["fast"])
        if models["smart"]:
            table["gemini"] = (GEMINI_BASE, os.getenv("GEMINI_API_KEY"), models["smart"])
    if os.getenv("GROQ_API_KEY"):
        table["groq"] = ("https://api.groq.com/openai/v1", os.getenv("GROQ_API_KEY"),
                         os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"))
    if os.getenv("OPENROUTER_API_KEY"):
        table["openrouter"] = ("https://openrouter.ai/api/v1", os.getenv("OPENROUTER_API_KEY"),
                               os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"))
    if os.getenv("MEDGEMMA_URL"):
        table["medgemma"] = (os.getenv("MEDGEMMA_URL").rstrip("/"), os.getenv("MEDGEMMA_KEY", "none"),
                             os.getenv("MEDGEMMA_MODEL", "medgemma-2-e4b-it"))
    return table


CHAINS = {
    "extract": ["gemma", "gemini", "groq", "openrouter", "medgemma"],
    "summary": ["gemini", "gemma", "groq", "openrouter", "medgemma"],
    "brief": ["medgemma", "gemini", "gemma", "groq", "openrouter"],
    "vision": ["gemini", "gemma", "medgemma"],
    "medgemma": ["medgemma"],
}


def status():
    table = providers()
    now = time.time()
    return {name: {"model": model, "cooling": _cool.get(name, 0) > now} for name, (_, _, model) in table.items()}


def chat(task, messages, max_tokens=900, temperature=0.2, json_mode=False):
    """Return {"text", "provider", "model", "seconds"} from the first provider that answers."""
    table = providers()
    errors = []
    for name in CHAINS[task]:
        if name not in table or _cool.get(name, 0) > time.time():
            continue
        base, key, model = table[name]
        body = {"model": model, "messages": messages, "max_tokens": max_tokens, "temperature": temperature}
        if json_mode and name in ("gemini", "groq", "openrouter"):
            body["response_format"] = {"type": "json_object"}
        if name == "gemma":
            # Gemma on AI Studio has no system role: fold it into the first user turn.
            body["messages"] = _fold_system(messages)
        started = time.time()
        try:
            r = httpx.post(f"{base}/chat/completions", json=body, timeout=TIMEOUT,
                           headers={"Authorization": f"Bearer {key}"})
            if r.status_code == 429:
                _cooldown(name, 60)
                errors.append(f"{name}: rate limited")
                continue
            r.raise_for_status()
            text = r.json()["choices"][0]["message"]["content"] or ""
            return {"text": text, "provider": name, "model": model, "seconds": round(time.time() - started, 2)}
        except Exception as error:  # noqa: BLE001
            _cooldown(name, 20)
            errors.append(f"{name}: {type(error).__name__}")
    raise NoModel("; ".join(errors) or "no language model configured")


def _cooldown(name, seconds):
    with _lock:
        _cool[name] = time.time() + seconds


def _fold_system(messages):
    system = "\n".join(m["content"] for m in messages if m["role"] == "system" and isinstance(m["content"], str))
    rest = [dict(m) for m in messages if m["role"] != "system"]
    if system and rest and isinstance(rest[0]["content"], str):
        rest[0]["content"] = system + "\n\n" + rest[0]["content"]
    return rest
