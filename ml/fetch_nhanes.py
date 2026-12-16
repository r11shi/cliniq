"""Download the NHANES public files used by ClinIQ's risk models (CDC, public domain)."""
import sys
import time
import urllib.request
from pathlib import Path

# H 2013-14, I 2015-16 (train); P = 2017-March 2020 pre-pandemic (train); L = Aug 2021-Aug 2023 (test).
# P replaces J (it contains the 2017-18 participants plus 2019-20). BP: BPX (manual) up to 2016,
# BPXO (oscillometric) from 2017. The chest-pain questionnaire (CDQ) was not released for L.
CYCLES = {"H": 2013, "I": 2015, "P": 2017, "L": 2021}
TABLES = ["DEMO", "BMX", "BPX", "BPXO", "GHB", "BIOPRO", "TCHOL", "HDL", "CBC",
          "SMQ", "MCQ", "BPQ", "DIQ", "CDQ"]
SKIP = {("BPX", "P"), ("BPX", "L"), ("BPXO", "H"), ("BPXO", "I"), ("CDQ", "L")}


def filename(table, suffix):
    return f"P_{table}.xpt" if suffix == "P" else f"{table}_{suffix}.xpt"
OUT = Path(__file__).resolve().parents[1] / "data" / "nhanes"


def fetch(table, suffix, year):
    target = OUT / filename(table, suffix)
    if target.exists() and target.stat().st_size > 1000:
        return target
    url = f"https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/{year}/DataFiles/{filename(table, suffix)}"
    for attempt in range(2):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                data = r.read()
            if data[:6] != b"HEADER":
                raise ValueError(f"{url} did not return an XPT file")
            target.write_bytes(data)
            return target
        except Exception as error:  # noqa: BLE001
            print(f"retry {table}_{suffix}: {error}", file=sys.stderr)
            time.sleep(2 ** attempt)
    print(f"MISSING {url}", file=sys.stderr)
    return None


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for suffix, year in CYCLES.items():
        for table in TABLES:
            if (table, suffix) in SKIP:
                continue
            path = fetch(table, suffix, year)
            if path:
                print(path.name, path.stat().st_size)
