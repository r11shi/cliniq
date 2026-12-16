"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Brain, FileSearch, Languages, ListChecks, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import Asha from "@/components/cliniq/Asha";

const CONDS = [["diabetes", "Diabetes"], ["heart_disease", "Heart disease"], ["hypertension", "High blood pressure"], ["stroke", "Stroke"], ["asthma", "Asthma"]];
const word = (a) => (a >= 0.9 ? "Excellent" : a >= 0.85 ? "Very good" : a >= 0.8 ? "Good" : "Fair");
const BENCH = [["benchmarks/medqa.json", "MedQA (US medical licensing exam)", "4 options"], ["benchmarks/pubmedqa.json", "PubMedQA (research abstracts)", "yes / no / maybe"], ["benchmarks/medmcqa.json", "MedMCQA (Indian medical entrance exams)", "4 options"]];

export default function Guide() {
  const [ev, setEv] = useState({});
  useEffect(() => { api("/evidence").then(setEv).catch(() => {}); }, []);
  const risk = ev["risk-models/nhanes-temporal.json"];

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-10">
      <div className="flex items-center gap-4">
        <Asha size={64} />
        <div>
          <p className="label-caps text-primary">ClinIQ in 5 minutes</p>
          <h1 className="text-3xl font-extrabold tracking-tight">How it works, and how good it is</h1>
        </div>
      </div>

      <Section title="What it is">
        <p>
          A <b>multilingual AI health assistant</b> that does three things: <b>explains your lab report</b> against medical guidelines, <b>screens your risk</b> for
          5 chronic diseases (diabetes, high BP, heart disease, stroke, asthma) with calibrated ML, and <b>keeps your health record</b> so you can track values and
          share a summary with a doctor. It works in English, Hindi and Marathi. It is <b>screening and decision support</b>: it never gives a final diagnosis or
          suggests medicines, and emergencies are always sent to 112 / 108.
        </p>
      </Section>

      <Section title="The method, simply: a team where each member does what it's good at">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [ShieldAlert, "Safety rules", "Spot emergencies in your words in 3 languages. Plain code, so they never hallucinate; they run first."],
            [FileSearch, "Guideline checker", "“HbA1c 7.1% is in the diabetes range”, with thresholds straight from ADA, ACC/AHA and WHO."],
            [Brain, "ML risk models", "Give the risk numbers. Trained on real CDC survey data, not guessed by a chatbot."],
            [ListChecks, "Question picker", "Asks the question that reduces uncertainty the most, so you answer 4–6 questions, not 40."],
            [Languages, "LLM (Gemini / Gemma / MedGemma)", "Understands what you type and explains the results in your language."],
            [ShieldCheck, "Fact checker", "Deletes any AI sentence not backed by a numbered fact, invented numbers, doses or diagnoses."],
          ].map(([Icon, t, d]) => (
            <div key={t} className="panel p-4">
              <Icon className="size-5 text-primary" />
              <p className="mt-2 font-bold">{t}</p>
              <p className="text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
        <p className="rounded-2xl bg-accent p-4 text-sm font-semibold text-accent-foreground">The key rule: the LLM never makes up a number. Numbers come from code or the ML model, and every sentence must cite a fact.</p>
      </Section>

      <Section title="How we tested it (methodology)">
        <ul className="list-disc space-y-1.5 pl-5">
          <li><b>Real data:</b> 17,961 adults from the US CDC's NHANES survey (2013–2018) with real blood tests. No synthetic data.</li>
          <li><b>Honest test:</b> trained on the 2013–16 surveys and tested on 2017–18 people the model never saw, a stricter test than a random split.</li>
          <li><b>Calibrated:</b> “30% risk” really means about 30 of 100 similar people have it.</li>
          <li><b>Knows when it doesn't know:</b> conformal prediction marks a result “uncertain” instead of guessing.</li>
          <li><b>Works without a report:</b> trained with randomly hidden fields, so missing labs are fine.</li>
          <li><b>MedGemma benchmarks:</b> standard medical exam datasets, fixed random sample, 95% confidence intervals, every answer saved for audit.</li>
        </ul>
      </Section>

      <Section title="How good is it (in numbers)">
        <p className="text-sm text-muted-foreground">
          AUROC: the chance the model ranks a random person <i>with</i> the condition above one <i>without</i> it. 0.5 is a coin flip, 1.0 is perfect. Tested on {risk?.conditions?.diabetes?.test?.full?.cliniq?.n?.toLocaleString() || "5,852"} unseen people.
        </p>
        <div className="panel divide-y divide-border">
          {CONDS.map(([k, label]) => {
            const c = risk?.conditions?.[k]?.test;
            const a = c?.full?.cliniq?.auroc;
            return (
              <div key={k} className="flex items-center gap-3 px-4 py-3">
                <span className="w-40 font-semibold">{label}</span>
                <div className="h-2 flex-1 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: a ? `${((a - 0.5) / 0.5) * 100}%` : 0 }} />
                </div>
                <span className="w-12 text-right font-mono text-sm font-bold">{a ? a.toFixed(2) : "…"}</span>
                <span className="hidden w-20 text-xs text-muted-foreground sm:block">{a ? word(a) : ""}</span>
              </div>
            );
          })}
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Calibration error is only 0.5–3.5 percentage points.</li>
          <li>Its confidence range holds the true answer 88–92% of the time (target 90%).</li>
          <li>It holds up for Asian participants too (diabetes 0.94, hypertension 0.85).</li>
          <li>Honest caveat: a simple logistic model is almost as accurate. The gains are calibration, “uncertain”, explanations and adaptive questions.</li>
        </ul>
        <div className="panel overflow-hidden">
          <p className="border-b border-border px-4 py-3 font-bold">MedGemma 2 (4B, 4-bit, CPU) on medical exams</p>
          {BENCH.map(([k, label, kind]) => {
            const b = ev[k];
            return (
              <div key={k} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 last:border-0">
                <span className="min-w-0 flex-1 text-sm font-semibold">{label}</span>
                {b ? (
                  <>
                    <span className="font-mono text-sm font-bold">{(b.accuracy * 100).toFixed(1)}%</span>
                    <span className="text-xs text-muted-foreground">95% CI {(b.wilson_95[0] * 100).toFixed(1)}–{(b.wilson_95[1] * 100).toFixed(1)} · n={b.n} · always-guess-most-common {(b.majority_class_baseline.accuracy * 100).toFixed(0)}% · {kind}</span>
                  </>
                ) : <span className="text-xs text-muted-foreground">running…</span>}
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Limits (say these out loud)">
        <ul className="list-disc space-y-1 pl-5">
          <li>NHANES is US data. Indian validation would need Indian data (for example, LASI).</li>
          <li>Labels mean “a doctor told you that you have…”, so undiagnosed people count as negatives.</li>
          <li>Free-tier LLMs have daily limits, and MedGemma needs its own ~6 GB server, so it is optional in the live app.</li>
          <li>It is not a medical device and has not been clinically validated.</li>
        </ul>
      </Section>

      <Link href="/chat/" className="btn-primary h-12 px-7">Try it with Asha <ArrowRight className="size-4" /></Link>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-3 leading-relaxed">
      <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
