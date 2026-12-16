"""Authenticated client for a ClinIQ Hugging Face Space."""
import json
import os
from functools import lru_cache

@lru_cache(maxsize=1)
def space_client():
    from gradio_client import Client
    return Client(os.environ["MED_SPACE"],token=os.getenv("HF_TOKEN"),verbose=False)

def space_predict(data, timeout=120):
    return space_client().submit(
        json.dumps(data,ensure_ascii=False),os.environ["MED_KEY"],api_name="/agenda",
    ).result(timeout=timeout)
