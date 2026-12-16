"""Download the NHANES public files used by ClinIQ's risk models (CDC, public domain)."""
import sys
import time
import urllib.request
from pathlib import Path

CYCLES = {"H": 2013, "I": 2015, "J": 2017}
TABLES = ["DEMO", "BMX", "BPX", "GHB", "BIOPRO", "TCHOL", "HDL", "CBC",
          "SMQ", "MCQ", "BPQ", "DIQ", "CDQ"]
OUT = Path(__file__).resolve().parents[1] / "data" / "nhanes"


def fetch(table, suffix, year):
    target = OUT / f"{table}_{suffix}.xpt"
    if target.exists() and target.stat().st_size > 1000:
        return target
    url = f"https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/{year}/DataFiles/{table}_{suffix}.xpt"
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
            path = fetch(table, suffix, year)
            if path:
                print(path.name, path.stat().st_size)
