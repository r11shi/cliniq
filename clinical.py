"""Clinical input contract and verified evidence passed to MedGemma."""
import datetime as dt
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

TOPICS = ("heart", "stroke", "bp", "diabetes")
MEASURES = {
    "heart": {"age": (1, 120), "ef": (0, 100), "creatinine": (0.01, 50), "sodium": (60, 220)},
    "bp": {"systolic": (40, 320), "diastolic": (20, 240)},
    "diabetes": {"a1c": (2, 25), "glucose": (10, 1500)},
    "stroke": {},
}

class Checkin(BaseModel):
    topic: Literal["heart", "stroke", "bp", "diabetes"]
    date: dt.date
    note: str = Field(default="", max_length=2000)
    measures: dict[str, float] = Field(default_factory=dict)
    language: Literal["en", "hi", "mr"] = "en"
    urgent: bool = False

    @field_validator("date")
    @classmethod
    def date_range(cls, value):
        if value > dt.datetime.now(dt.timezone.utc).date() + dt.timedelta(days=1) or value.year < 1900:
            raise ValueError("Invalid check-in date.")
        return value

    @model_validator(mode="after")
    def validate_observations(self):
        for field, value in self.measures.items():
            limits = MEASURES[self.topic].get(field)
            if limits is None or not limits[0] <= value <= limits[1]:
                raise ValueError("Check the measurement and unit.")
        if {"systolic", "diastolic"} <= self.measures.keys() and self.measures["systolic"] <= self.measures["diastolic"]:
            raise ValueError("Systolic must exceed diastolic.")
        if not self.note.strip() and not self.measures:
            raise ValueError("Enter a note or a measurement.")
        return self

def evidence(current, timeline):
    """Use bounded, same-topic data. Earlier clinical feedback may change the agenda."""
    earlier = [row for row in timeline if row["topic"] == current["topic"] and
               (row["date"], row["created"], row["id"]) < (current["date"], current["created"], current["id"])]
    relevant = sorted(earlier, key=lambda row: (row["date"], row["created"], row["id"]), reverse=True)[:3]
    previous = [{key:row[key] for key in ("id", "date", "note", "measures")} |
                {"feedback": [review["text"][:400] for review in row["reviews"][:1]]}
                for row in relevant]
    return {"topic":current["topic"], "language":current["language"],
            "current": {key:current[key] for key in ("id","date","note","measures")},
            "history":previous, "missing": sorted(MEASURES[current["topic"]].keys() - current["measures"].keys())}

def verify_agenda(data, result):
    entries = {row["id"]: row for row in [data["current"], *data["history"]]}
    if not isinstance(result, list) or not 1 <= len(result) <= 4:
        raise ValueError("Invalid agenda.")
    agenda = []
    for item in result:
        kind, source, quote = item["kind"], item["source"], item["quote"]
        if kind not in ("change", "barrier", "report", "followup") or source not in entries:
            raise ValueError("Unknown evidence.")
        row = entries[source]
        if not isinstance(quote, str) or len(quote) > 180:
            raise ValueError("Invalid quote.")
        if quote and not any(quote in text for text in [row["note"], *row.get("feedback", [])]):
            raise ValueError("Quote absent from source.")
        if not quote and not row["measures"]:
            raise ValueError("Source lacks measurements.")
        clean = dict(kind=kind, source=source, quote=quote)
        if clean not in agenda:
            agenda.append(clean)
    return agenda

def handoff(current, timeline):
    context = evidence(current, timeline)
    comparison = {}
    for field,value in current["measures"].items():
        if field == "age":
            continue
        past = next((row for row in context["history"] if field in row["measures"]),None)
        if past:
            previous = past["measures"][field]
            comparison[field] = dict(value=previous, date=past["date"], delta=round(value-previous,3))
    return dict(comparison=comparison, missing=context["missing"])

def survey_results(topic):
    report = json.loads((Path(__file__).parent/"web"/"survey.json").read_text())
    fit = report["targets"].get(topic)
    if fit is None:
        return None
    return dict(n=report["test"],events=fit["events"],metrics=fit["metrics"])


def research(current):
    if current["topic"] != "heart":
        return None
    model = json.loads((Path(__file__).parent/"web"/"model.js").read_text().split("=",1)[1].rstrip().rstrip(";"))
    values = [current["measures"].get(key) for key in ("age","ef","creatinine","sodium")]
    if any(value is None or not lo <= value <= hi for value,(lo,hi) in zip(values,model["bounds"])):
        return None
    import math
    contributions = [(v-mean)/sd*coef for v,mean,sd,coef in zip(values,model["mean"],model["sd"],model["coef"])]
    return dict(endpoint="90-day mortality · UCI heart failure cohort", estimate=1/(1+math.exp(-model["intercept"]-sum(contributions))),
                metrics=model["metrics"], n=model["n"])
