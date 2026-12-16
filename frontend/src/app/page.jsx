"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ArrowRight, FileSearch, FolderHeart, Share2, Stethoscope } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Asha from "@/components/cliniq/Asha";
import { Logo } from "@/components/AppShell";

const LANGS = [["en", "EN"], ["hi", "हिं"], ["mr", "मरा"]];

export default function Landing() {
  const { lang, setLang } = useLang();
  const [risk, setRisk] = useState(null);
  useEffect(() => {
    api("/evidence").then((e) => setRisk(e["risk-models/nhanes-temporal.json"])).catch(() => {});
  }, []);
  const auc = (k) => risk?.conditions?.[k]?.test?.full?.cliniq?.auroc;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-5">
        <Logo />
        <nav className="ml-8 hidden gap-6 text-sm font-semibold text-muted-foreground md:flex">
          <a href="#how" className="hover:text-foreground">Features</a>
          <Link href="/guide/" className="hover:text-foreground">Guide</Link>
          <Link href="/evidence/" className="hover:text-foreground">Results</Link>
          <Link href="/doctor/" className="hover:text-foreground">For doctors</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden rounded-full bg-muted p-0.5 sm:flex">
            {LANGS.map(([c, l]) => (
              <button key={c} onClick={() => setLang(c)} className={`rounded-full px-3 py-1 text-xs font-bold ${lang === c ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{l}</button>
            ))}
          </div>
          <Link href="/login/" className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold hover:bg-muted sm:inline-flex">Sign in</Link>
          <Link href="/chat/" className="btn-primary h-10">Start</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 md:grid-cols-[1.1fr_1fr] md:pt-14">
        <div>
          <span className="chip">AI report reader · Risk screening · Health record</span>
          <h1 className="mt-5 text-[42px] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Know what your health report <span className="text-primary">really says.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Upload a blood report or describe how you feel, in English, हिन्दी or मराठी. Asha explains every value against medical guidelines, screens your risk
            for diabetes, high BP, heart disease, stroke and asthma, and keeps it all in your health record, ready to share with a doctor.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/chat/" className="btn-primary h-12 px-7 text-[15px]">Check my report <ArrowRight className="size-4" /></Link>
            <Link href="/doctor/" className="btn-ghost h-12 px-6 text-[15px]"><Stethoscope className="size-4" /> I&apos;m a doctor</Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Free · No sign-up needed · Screening, not a final diagnosis · Emergency: 112 / 108</p>
        </div>

        {/* Chat preview */}
        <div className="relative">
          <div className="absolute -inset-6 -z-10 rounded-[48px] bg-[radial-gradient(circle_at_30%_20%,rgba(52,195,143,0.25),transparent_60%)]" />
          <div className="panel space-y-3 p-4">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <Asha size={44} />
              <div>
                <p className="font-bold leading-tight">Asha</p>
                <p className="text-xs text-muted-foreground">Online · Your health report assistant</p>
              </div>
            </div>
            <Preview who="asha">Hi! Tell me what&apos;s bothering you, or share your report 🙂</Preview>
            <Preview who="me">मेरी HbA1c 7.2 आई है, और सीढ़ियां चढ़ते सांस फूलती है</Preview>
            <Preview who="asha">
              <span className="block font-semibold">HbA1c 7.2% is in the diabetes range (ADA) <Cite>F3</Cite></span>
              <span className="mt-2 flex gap-2">
                <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-300">Diabetes · discuss</span>
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-foreground">Stroke · not flagged</span>
              </span>
            </Preview>
            <Preview who="asha" mood="celebrate">Saved to your health record. Share it with your doctor by QR ✅</Preview>
          </div>
        </div>
      </section>

      {/* Numbers */}
      <section className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["17,961", "real adults the risk models learned from (CDC NHANES)"],
            [auc("diabetes") ? auc("diabetes").toFixed(2) : "0.94", "diabetes AUROC on a later survey the model never saw"],
            ["4–6", "questions, picked because they matter most for you"],
            ["100%", "of shown AI sentences cite your data or a guideline"],
          ].map(([n, l]) => (
            <div key={l} className="panel p-5">
              <p className="text-3xl font-extrabold tracking-tight text-primary">{n}</p>
              <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <p className="label-caps text-primary">What ClinIQ does</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight">Understand. Screen. Keep track.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            [FileSearch, "Understand your report", "Upload a PDF or photo. Every value is read, shown with its source line, and explained against ADA, ACC/AHA and WHO guidelines."],
            [Activity, "Screen your risk", "Calibrated risk for 5 chronic diseases from models trained on 17,961 real people. It says “uncertain” when it can't tell."],
            [FolderHeart, "Keep your health record", "Every check-up is saved. See your HbA1c, BP and cholesterol change over time, on any device."],
            [Share2, "Share with a doctor", "One tap makes a structured doctor summary with a QR code, where every line is traceable to your data."],
          ].map(([Icon, title, body], n) => (
            <div key={title} className="panel p-6">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent"><Icon className="size-5 text-primary" /></span>
                <span className="text-sm font-extrabold text-muted-foreground/60">0{n + 1}</span>
              </div>
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="grid gap-8 rounded-[32px] bg-primary p-8 text-primary-foreground md:grid-cols-2 md:p-12">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">AI talks. It never makes up the numbers.</h2>
            <p className="mt-4 opacity-85">
              Language models understand your words and explain results. Every number comes from models trained on real survey data or from published guidelines,
              and a checker removes any AI sentence that can&apos;t be traced back to your data.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/guide/" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#0b5c40]">Read the 5-minute guide <ArrowRight className="size-4" /></Link>
              <Link href="/evidence/" className="inline-flex h-11 items-center rounded-full px-5 text-sm font-bold ring-1 ring-white/40">All results</Link>
            </div>
          </div>
          <div className="space-y-2.5">
            {[
              ["Safety rules", "Emergency signs in EN / HI / MR trigger 112 / 108 advice, independent of any AI"],
              ["Guideline checker", "ADA, ACC/AHA, WHO thresholds for your lab values"],
              ["Calibrated ML", "Trained 2013–16, tested on 2017–18. Says “uncertain” when unsure"],
              ["Gemini · Gemma · MedGemma", "Understand Hindi/Marathi, explain, write the doctor brief"],
              ["Fact checker", "Drops uncited sentences, invented numbers, doses, diagnoses"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-sm font-bold">{k}</p>
                <p className="text-sm opacity-80">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 pb-10 text-xs text-muted-foreground">
        ClinIQ explains lab reports and screens risk. It is decision support, not a final diagnosis or a prescription. In an emergency call 112 or 108. Major Project I · 2026–27.
      </footer>
    </div>
  );
}

function Preview({ who, children, mood }) {
  if (who === "me") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-[20px] rounded-br-md bg-primary px-4 py-2 text-sm text-primary-foreground">{children}</div>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <Asha size={28} mood={mood} ring={false} />
      <div className="max-w-[85%] rounded-[20px] rounded-tl-md bg-muted px-4 py-2 text-sm">{children}</div>
    </div>
  );
}

function Cite({ children }) {
  return <span className="ml-1 rounded-full border border-primary/40 px-1.5 font-mono text-[10px] text-primary">{children}</span>;
}
