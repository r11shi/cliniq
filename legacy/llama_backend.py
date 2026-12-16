"""Text inference on a local llama.cpp server."""
import json
import os
from urllib.parse import urlsplit
from urllib.request import Request, ProxyHandler, build_opener

LOOPBACK = {"127.0.0.1", "::1", "localhost"}
ALIAS = "medgemma-2-e4b"
OPENER = build_opener(ProxyHandler({}))

def endpoint():
    url=urlsplit(os.environ["MED_LLAMA_URL"])
    if (url.scheme!="http" or url.hostname not in LOOPBACK or url.username or url.password
        or url.path not in {"","/"} or url.query or url.fragment):
        raise ValueError("MED_LLAMA_URL must be a local HTTP origin.")
    return url.geturl().rstrip("/")

def generate_local(prompt, limit, choice_letters=False):
    payload=dict(model=ALIAS,messages=[dict(role="user",content=prompt)],
                 temperature=0,max_tokens=limit,stream=False,
                 chat_template_kwargs={"enable_thinking":False})
    if choice_letters:
        payload["grammar"]="root ::= [ABCD]"
    request=Request(endpoint()+"/v1/chat/completions",data=json.dumps(payload).encode(),
                    headers={"Content-Type":"application/json"})
    with OPENER.open(request,timeout=120) as response:
        result=json.loads(response.read(262144))
    if result.get("model")!=ALIAS:
        raise RuntimeError("Unexpected local model alias.")
    return result["choices"][0]["message"]["content"].strip()
