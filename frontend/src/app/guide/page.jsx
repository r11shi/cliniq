"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Brain, FileSearch, Languages, ListChecks, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import Sakhi from "@/components/cliniq/Sakhi";

const CONDS = [["diabetes", "Diabetes"], ["heart_disease", "Heart disease"], ["hypertension", "High blood pressure"], ["stroke", "Stroke"], ["asthma", "Asthma"]];
const BENCH = [["benchmarks/medqa.json", "US licensing exam (MedQA)"], ["benchmarks/pubmedqa.json", "Research questions (PubMedQA)"], ["benchmarks/medmcqa.json", "Indian entrance exams (MedMCQA)"]];

export default function Guide() {
  const [ev, setEv] = useState({});
  useEffect(() => { api("/evidence").then(setEv).catch(() => {}); }, []);
  const risk = ev["risk-models/nhanes-temporal.json"];
  const older = ev["risk-models/nhanes-temporal-v1-test-2017-18.json"];
  const auc = (r, k) => r?.conditions?.[k]?.test?.full?.cliniq?.auroc;

  return (
    <div className="space-y-12 pb-10">
      <div className="flex flex-col items-center gap-4 text-center">
        <Sakhi size={72} bob />
        <h1 className="text-4xl font-semibold">How ClinIQ works</h1>
        <p className="max-w-md text-muted-foreground">Report explained, risk screened, right doctor suggested. In English, Hindi or Marathi.</p>
      </div>

      <Section title="Each part does one job">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [ShieldAlert, "Safety rules", "Catch emergencies first."],
            [FileSearch, "Guidelines", "Compare values with ADA, AHA, WHO."],
            [Brain, "ML models", "Calculate risk from real data."],
            [ListChecks, "Smart questions", "Only the ones that matter."],
            [Languages, "LLM", "Understands you, explains simply."],
            [ShieldCheck, "Fact checker", "Removes anything unbacked."],
          ].map(([Icon, t, d]) => (
            <div key={t} className="panel hover-lift flex items-center gap-4 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent"><Icon className="size-5 text-primary" /></span>
              <div><p className="font-semibold">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div>
            </div>
          ))}
        </div>
        <p className="text-center font-display text-xl font-semibold">The AI talks. It never invents a number.</p>
      </Section>

      <Section title="The data">
        <div className="grid grid-cols-3 gap-3 text-center">
          {[["29,951", "adults, real lab tests"], ["2013–2023", "4 survey rounds"], ["0", "synthetic rows"]].map(([n, l]) => (
            <div key={l} className="panel hover-lift p-4"><p className="font-display text-2xl font-semibold">{n}</p><p className="text-xs text-muted-foreground">{l}</p></div>
          ))}
        </div>
        <p className="text-muted-foreground">CDC NHANES: the only free national survey that measures blood tests, BP and body size on the same people. We train on 2013–2020 and test on the newest round (2021–23), like using the model in a later year.</p>
      </Section>

      <Section title="How accurate">
        <p className="text-sm text-muted-foreground">AUROC on people the models never saw. 0.5 = coin flip, 1.0 = perfect.</p>
        <div className="panel space-y-3 p-5">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex-1" />
            <span className="w-24 text-right">Newest round<br />{risk?.conditions?.diabetes?.test?.full?.cliniq?.n?.toLocaleString() || "8,148"} people</span>
            <span className="w-24 text-right">All questions asked<br />{older?.conditions?.diabetes?.test?.full?.cliniq?.n?.toLocaleString() || "5,852"} people</span>
          </div>
          {CONDS.map(([k, label]) => {
            const a = auc(risk, k), b = auc(older, k);
            return (
              <div key={k} className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <span className="flex-1 text-[15px] font-medium">{label}</span>
                  <span className="w-24 text-right font-display text-lg font-semibold">{a ? a.toFixed(2) : "…"}</span>
                  <span className="w-24 text-right font-display text-lg text-muted-foreground">{b ? b.toFixed(2) : "…"}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary animate-grow" style={{ width: a ? `${((a - 0.5) / 0.5) * 100}%` : 0 }} /></div>
              </div>
            );
          })}
          <p className="pt-1 text-xs text-muted-foreground">The newest round skipped family-history and chest-pain questions, so its scores are lower, most of all for asthma. The app asks those questions, so real use is closer to the right column.</p>
        </div>
        <div className="panel space-y-3 p-5">
          <p className="font-semibold">MedGemma on medical exams</p>
          {BENCH.map(([k, label]) => {
            const b = ev[k];
            return (
              <div key={k} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 text-[15px]">{label}</span>
                {b ? <span title={`95% CI ${(b.wilson_95[0] * 100).toFixed(1)}–${(b.wilson_95[1] * 100).toFixed(1)}% · n=${b.n} · baseline ${(b.majority_class_baseline.accuracy * 100).toFixed(0)}%`} className="font-display text-lg font-semibold">{(b.accuracy * 100).toFixed(0)}%</span>
                   : <span className="text-sm text-muted-foreground">running…</span>}
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Limits">
        <ul className="space-y-1.5 text-muted-foreground">
          <li>• Screening, not a diagnosis.</li>
          <li>• Trained on US data; India validation is next.</li>
          <li>• Labels are "a doctor told you", so undiagnosed people count as healthy.</li>
          <li>• Not clinically validated yet.</li>
        </ul>
      </Section>

      <div className="text-center"><Link href="/chat/" className="btn-primary h-12 px-7">Try it <ArrowRight className="size-4" /></Link></div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-4 leading-relaxed">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
