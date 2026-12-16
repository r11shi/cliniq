"""Build the ClinIQ analysis table from NHANES public files.

Adults 18+, one row per participant. NHANES codes 7/9 (refused / don't know)
become missing. Labels are physician-told diagnoses reported by the participant.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from cliniq.features import FEATURE_KEYS  # noqa: E402

DATA = ROOT / "data" / "nhanes"
# P (2017-March 2020) is the pre-pandemic file that NHANES released instead of a separate 2019-20
# cycle; it contains the 2017-18 participants. L (Aug 2021-Aug 2023) is the newest cycle.
CYCLE_YEAR = {"H": "2013-2014", "I": "2015-2016", "P": "2017-2020", "L": "2021-2023"}


def read(table, suffix):
    name = f"P_{table}.xpt" if suffix == "P" else f"{table}_{suffix}.xpt"
    path = DATA / name
    if not path.exists():
        return None
    return pd.read_sas(path, format="xport", encoding=None).set_index("SEQN")


def col(frame, name, index):
    """A column, or all-missing when the table or question was not released for this cycle."""
    if frame is None or name not in frame:
        return pd.Series(np.nan, index=index)
    return frame[name]


def yes_no(series):
    """NHANES 1=yes, 2=no; anything else is missing."""
    return series.map({1.0: 1.0, 2.0: 0.0})


def cycle(suffix):
    demo = read("DEMO", suffix)
    frame = pd.DataFrame(index=demo.index)
    frame["cycle"] = CYCLE_YEAR[suffix]
    frame["age"] = demo.RIDAGEYR
    frame["male"] = (demo.RIAGENDR == 1).astype(float)
    frame["asian"] = (demo.RIDRETH3 == 6).astype(float)

    bmx = read("BMX", suffix)
    frame["bmi"] = bmx.BMXBMI
    frame["waist_cm"] = bmx.BMXWAIST

    bpx = read("BPX", suffix)
    if bpx is not None:  # 2013-2016: manual (auscultatory) readings
        sys_cols = [c for c in ["BPXSY1", "BPXSY2", "BPXSY3"] if c in bpx]
        dia_cols = [c for c in ["BPXDI1", "BPXDI2", "BPXDI3"] if c in bpx]
        # A diastolic of 0 is an NHANES artefact of the auscultation protocol.
        frame["sbp"] = bpx[sys_cols].mean(axis=1)
        frame["dbp"] = bpx[dia_cols].where(bpx[dia_cols] > 0).mean(axis=1)
        frame["pulse"] = bpx.BPXPLS
    else:  # 2017 onwards: oscillometric device readings
        bpo = read("BPXO", suffix)
        frame["sbp"] = bpo[["BPXOSY1", "BPXOSY2", "BPXOSY3"]].mean(axis=1)
        frame["dbp"] = bpo[["BPXODI1", "BPXODI2", "BPXODI3"]].mean(axis=1)
        frame["pulse"] = bpo[["BPXOPLS1", "BPXOPLS2", "BPXOPLS3"]].mean(axis=1)

    frame["hba1c"] = read("GHB", suffix).LBXGH
    bio = read("BIOPRO", suffix)
    frame["glucose"] = bio.LBXSGL
    frame["triglycerides"] = bio.LBXSTR
    frame["creatinine"] = bio.LBXSCR
    frame["uric_acid"] = bio.LBXSUA
    frame["alt"] = bio.LBXSATSI
    frame["total_chol"] = read("TCHOL", suffix).LBXTC
    frame["hdl"] = read("HDL", suffix).LBDHDD
    cbc = read("CBC", suffix)
    frame["hemoglobin"] = cbc.LBXHGB
    frame["wbc"] = cbc.LBXWBCSI
    frame["eosinophils_pct"] = cbc.LBXEOPCT
    frame["platelets"] = cbc.LBXPLTSI

    smq = read("SMQ", suffix)
    frame["smoker_ever"] = yes_no(smq.SMQ020)
    now = smq.SMQ040.map({1.0: 1.0, 2.0: 1.0, 3.0: 0.0})
    frame["smoker_now"] = now.where(frame.smoker_ever.reindex(smq.index) != 0, 0.0)

    mcq = read("MCQ", suffix)
    # Family-history questions were dropped from the 2021-23 questionnaire: missing there.
    frame["family_heart"] = yes_no(col(mcq, "MCQ300A", mcq.index))
    frame["family_asthma"] = yes_no(col(mcq, "MCQ300B", mcq.index))
    frame["family_diabetes"] = yes_no(col(mcq, "MCQ300C", mcq.index))

    cdq = read("CDQ", suffix)  # not released for 2021-23: all missing there
    idx = cdq.index if cdq is not None else frame.index
    chest = yes_no(col(cdq, "CDQ001", idx))
    frame["chest_pain"] = chest
    exertion = yes_no(col(cdq, "CDQ002", idx))
    frame["chest_pain_exertion"] = exertion.where(chest != 0, 0.0) if cdq is not None else exertion
    frame["chest_pain_relieved_rest"] = yes_no(col(cdq, "CDQ005", idx))
    frame["severe_chest_pain"] = yes_no(col(cdq, "CDQ008", idx))
    frame["dyspnea_exertion"] = yes_no(col(cdq, "CDQ010", idx))

    # Labels: physician-told diagnoses. Borderline diabetes counts as no diabetes.
    diq = read("DIQ", suffix)
    frame["y_diabetes"] = diq.DIQ010.map({1.0: 1.0, 2.0: 0.0, 3.0: 0.0})
    frame["y_hypertension"] = yes_no(read("BPQ", suffix).BPQ020)
    heart = pd.concat([yes_no(mcq[c]) for c in ["MCQ160B", "MCQ160C", "MCQ160D", "MCQ160E"]], axis=1)
    frame["y_heart_disease"] = pd.Series(np.where(heart.eq(1).any(axis=1), 1.0,
                                        np.where(heart.eq(0).all(axis=1), 0.0, np.nan)), index=mcq.index)
    frame["y_stroke"] = yes_no(mcq.MCQ160F)
    ever = yes_no(mcq.MCQ010)
    still = yes_no(mcq.MCQ035)
    frame["y_asthma"] = pd.Series(np.where(ever == 0, 0.0, np.where((ever == 1) & (still == 1), 1.0,
                                 np.where((ever == 1) & (still == 0), 0.0, np.nan))), index=mcq.index)
    return frame[frame.age >= 18]


def build():
    table = pd.concat([cycle(s) for s in CYCLE_YEAR])
    missing = [k for k in FEATURE_KEYS if k not in table]
    if missing:
        raise SystemExit(f"Features not built: {missing}")
    return table


if __name__ == "__main__":
    table = build()
    out = ROOT / "data" / "nhanes_adults.csv"
    table.to_csv(out)
    print(out, table.shape)
    print(table.groupby("cycle")[[c for c in table if c.startswith("y_")]].agg(["mean", "count"]).round(3).T)
