"""Stage the minimal worker files for a Hugging Face Space without uploading secrets."""
import argparse
import shutil
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination",type=Path)
    output=parser.parse_args().destination
    output.mkdir(parents=True,exist_ok=False)
    for filename in ("space_app.py","med.py","clinical.py","llama_backend.py","requirements-med.txt"):
        shutil.copy2(ROOT/filename,output/filename)
    shutil.copy2(ROOT/"requirements-space.txt",output/"requirements.txt")
    (output/"README.md").write_text(
        """---
title: ClinIQ MedGemma Worker
sdk: gradio
app_file: space_app.py
---

# ClinIQ MedGemma worker

Configure HF_TOKEN and MED_KEY using Space secrets. The app and benchmark runner call the worker's /agenda endpoint. Use de-identified questions and public benchmark data.
""")
    print(f"Staged worker at {output}")

if __name__=="__main__":
    main()
