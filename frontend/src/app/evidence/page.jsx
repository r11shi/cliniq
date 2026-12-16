"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";

const f3 = (x) => (x === undefined || x === null ? "—" : x.toFixed(3));
const p1 = (x) => (x === undefined || x === null ? "—" : `${(x * 100).toFixed(1)}%`);

function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className={`px-3 py-2 ${j ? "font-mono tabular-nums" : ""}`}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Evidence() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api("/evidence").then(setData).catch(() => setData({}));
  }, []);
  if (!data) return <div className="grid min-h-[40vh] place-items-center"><Loader2 className="size-6 animate-spin" /></div>;
  const risk = data["risk-models/nhanes-temporal.json"];
  const benches = Object.entries(data).filter(([k, v]) => v && v.accuracy !== undefined && v.dataset);
  const other = Object.entries(data).filter(([k]) => k.startsWith("benchmarks/") || k.startsWith("system/"));

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Evidence</h1>
        <p className="max-w-3xl text-muted-foreground">
          Every number here is read from result files in the repository, produced by scripts anyone can rerun. Nothing is typed in by hand.
        </p>
      </div>

      {risk && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Risk models: temporal validation</h2>
          <p className="text-sm text-muted-foreground">
            Trained on NHANES {risk.train_cycles.join(" + ")} and tested on {risk.test_cycle}, a later survey cycle never seen in training. Labels are physician-told diagnoses.
            Model selection used a held-out calibration set, never the test set.
          </p>
          <Table
            head={["Condition", "Model", "AUROC (95% CI)", "Logistic baseline", "AUPRC", "Brier", "ECE", "Test n (+)"]}
            rows={Object.entries(risk.conditions).map(([k, v]) => {
              const m = v.test.full.cliniq;
              return [k.replace("_", " "), v.selected_model, `${f3(m.auroc)} (${f3(m.auroc_ci95[0])}–${f3(m.auroc_ci95[1])})`, f3(v.test.full.logistic_baseline.auroc), f3(m.auprc), f3(m.brier), f3(m.ece), `${m.n} (${m.positives})`];
            })}
          />
          <h3 className="font-medium">How well it works with less information</h3>
          <Table
            head={["Condition", "Full data", "No lab report", "Questionnaire only", "Labs + age/sex only"]}
            rows={Object.entries(risk.conditions).map(([k, v]) => [
              k.replace("_", " "),
              f3(v.test.full.cliniq.auroc),
              f3(v.test.no_labs.cliniq.auroc),
              f3(v.test.questionnaire_only.cliniq.auroc),
              f3(v.test.labs_and_demographics.cliniq.auroc),
            ])}
          />
          <h3 className="font-medium">Conformal uncertainty (target coverage 90%) and the Asian-participant subgroup</h3>
          <Table
            head={["Condition", "Coverage", "Coverage (positives)", "Uncertain rate", "Asian subgroup AUROC", "Asian n (+)"]}
            rows={Object.entries(risk.conditions).map(([k, v]) => {
              const c = v.test.full.conformal;
              const a = v.test.full.asian_subgroup;
              return [k.replace("_", " "), p1(c.coverage), p1(c.coverage_positive), p1(c.uncertain_rate), f3(a?.auroc), a ? `${a.n} (${a.positives})` : "—"];
            })}
          />
        </section>
      )}

      {benches.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Medical knowledge benchmarks</h2>
          <Table
            head={["File", "Model", "Dataset", "n", "Accuracy", "95% CI"]}
            rows={benches.map(([k, v]) => [k, v.model || v.checkpoint || "—", v.dataset, v.n ?? v.count ?? "—", p1(v.accuracy), v.wilson_95 ? `${p1(v.wilson_95[0])}–${p1(v.wilson_95[1])}` : "—"])}
          />
        </section>
      )}

      {other.map(([k, v]) => (
        <section key={k} className="space-y-2">
          <h2 className="text-lg font-semibold">{v.title || k}</h2>
          {v.summary && <p className="text-sm text-muted-foreground">{v.summary}</p>}
          {v.table && <Table head={v.table.head} rows={v.table.rows} />}
        </section>
      ))}
    </div>
  );
}
