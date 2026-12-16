"""Optional Hugging Face ZeroGPU worker for de-identified demos."""
import hmac
import json
import os

import gradio as gr
import spaces

os.environ["CLINIQ_DEVICE"] = "cuda"
from med import agenda, answer_exam_batch, chat_plan, load

KEY = os.environ["MED_KEY"]
if len(KEY) < 32:
    raise RuntimeError("Configure a high-entropy MED_KEY in Space secrets.")
load()

@spaces.GPU(duration=60)
def infer(data):
    if data.get("mode")=="benchmark":
        return answer_exam_batch(data["items"],parse_leading_choice=data.get("parse_leading_choice") is True)
    if data.get("mode")=="chat_plan":
        return chat_plan(data["data"])
    return agenda(data)

def process(payload, credential):
    if not hmac.compare_digest(credential,KEY):
        raise gr.Error("Worker authorization required.")
    if len(payload.encode())>32768:
        raise gr.Error("Input too large.")
    try:
        return infer(json.loads(payload))
    except Exception:
        raise gr.Error("Model unavailable.")

demo = gr.Interface(fn=process,inputs=[gr.Textbox(label="Evidence JSON"),
  gr.Textbox(label="Worker key",type="password")],outputs=gr.JSON(),
  api_name="agenda",analytics_enabled=False,flagging_mode="never")
demo.queue().launch()
