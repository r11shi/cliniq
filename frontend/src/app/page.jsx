"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileText, Mic, ShieldAlert, Sparkles, Brain, Quote, Stethoscope, Languages } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";

const PIPELINE = [
  { icon: FileText, title: "Reads the report", body: "PDF text parsing, or MedGemma / Gemini vision for photos. Every value keeps the line it came from, and you confirm it." },
  { icon: Mic, title: "Listens in your language", body: "Voice or text in English, Hindi or Marathi, turned into a validated clinical state." },
  { icon: Brain, title: "Asks only what matters", body: "The next question is the one with the highest expected information gain across five conditions." },
  { icon: Sparkles, title: "Calibrated ML, honest uncertainty", body: "Models trained on 2013–16 NHANES and tested on 2017–18. Conformal sets say \"uncertain\" instead of guessing." },
  { icon: ShieldAlert, title: "Independent red flags", body: "Fixed rules and multilingual keywords catch stroke, heart attack and breathing emergencies, even when every AI is offline." },
  { icon: Quote, title: "Every sentence cites a source", body: "Model-written text is checked claim by claim. Sentences without evidence, invented numbers or doses are removed." },
];

export default function Home() {
  const { t } = useLang();
  const [risk, setRisk] = useState(null);
  useEffect(() => {
    api("/evidence").then((e) => setRisk(e["risk-models/nhanes-temporal.json"])).catch(() => {});
  }, []);
  const auroc = risk && Object.entries(risk.conditions).map(([k, v]) => [k, v.test.full.cliniq.auroc]);

  return (
    <div className="stagger space-y-16">
      <section className="grid gap-10 pt-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs text-muted-foreground">
            <Languages className="size-3.5" /> English · हिन्दी · मराठी
          </span>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Walk into your consultation <span className="text-primary">prepared</span>.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Bring a lab report and describe how you feel. ClinIQ checks for warning signs, explains what your values
            show, estimates five conditions with calibrated uncertainty, and writes a brief your doctor can verify line by line.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/check/" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90">
              {t("start")} <ArrowRight className="size-4" />
            </Link>
            <Link href="/doctor/" className="inline-flex h-11 items-center gap-2 rounded-lg border px-5 font-medium hover:bg-accent">
              <Stethoscope className="size-4" /> {t("doctorMode")}
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <p className="mb-3 text-sm font-medium">Temporal validation, NHANES 2017–18 (never seen in training)</p>
          <div className="space-y-2.5">
            {(auroc || [["diabetes"], ["hypertension"], ["heart_disease"], ["stroke"], ["asthma"]]).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="capitalize">{k.replace("_", " ")}</span>
                  <span className="font-mono">{v ? v.toFixed(3) : "…"}</span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: v ? `${(v - 0.5) * 200}%` : 0 }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            AUROC, where 0.5 is chance and 1.0 is perfect. Calibration error ≤ 0.035 for every condition.{" "}
            <Link href="/evidence/" className="text-primary underline-offset-2 hover:underline">All results →</Link>
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold">One engine, each part doing what it is best at</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PIPELINE.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border bg-card p-5">
              <Icon className="mb-3 size-5 text-primary" />
              <h3 className="font-medium">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 rounded-2xl border bg-card p-6 md:grid-cols-3">
        <div>
          <h3 className="font-medium">For patients</h3>
          <p className="mt-1 text-sm text-muted-foreground">Understand your report, know when to go today, and know which questions to ask. No account, no name collected.</p>
        </div>
        <div>
          <h3 className="font-medium">For health workers</h3>
          <p className="mt-1 text-sm text-muted-foreground">Guide a patient through a structured intake in their language, then hand over a printable brief.</p>
        </div>
        <div>
          <h3 className="font-medium">For doctors</h3>
          <p className="mt-1 text-sm text-muted-foreground">Open a shared brief in SOAP format. Each line links to the report value or patient answer behind it.</p>
        </div>
      </section>
    </div>
  );
}
