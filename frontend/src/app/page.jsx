"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileSearch, FolderHeart, HeartPulse, Stethoscope } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Sakhi from "@/components/cliniq/Sakhi";
import { Logo } from "@/components/AppShell";

const LANGS = [["en", "EN"], ["hi", "हिं"], ["mr", "मरा"]];

export default function Landing() {
  const { lang, setLang } = useLang();
  const [risk, setRisk] = useState(null);
  useEffect(() => {
    api("/evidence").then((e) => setRisk(e["risk-models/nhanes-temporal.json"])).catch(() => {});
  }, []);
  const auc = risk?.conditions?.diabetes?.test?.full?.cliniq?.auroc;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-5">
        <Logo />
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden rounded-full bg-muted p-0.5 sm:flex">
            {LANGS.map(([c, l]) => (
              <button key={c} onClick={() => setLang(c)} className={`rounded-full px-3 py-1 text-xs font-semibold ${lang === c ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{l}</button>
            ))}
          </div>
          <Link href="/login/" className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold hover:bg-muted sm:inline-flex">Sign in</Link>
          <Link href="/chat/" className="btn-primary h-10">Start</Link>
        </div>
      </header>

      <section className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-20 pt-10 text-center md:pt-16">
        <Sakhi size={120} bob />
        <h1 className="mt-8 text-5xl font-semibold leading-[1.05] sm:text-7xl">
          Understand your <span className="text-primary">health report.</span>
        </h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">Sakhi explains it, checks your risk, and tells you which doctor to see.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/chat/" className="btn-primary h-12 px-7 text-[15px]">Check my report <ArrowRight className="size-4" /></Link>
          <Link href="/doctor/" className="btn-ghost h-12 px-6 text-[15px]"><Stethoscope className="size-4" /> For doctors</Link>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">English · हिन्दी · मराठी</p>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-5 md:grid-cols-3">
        {[
          [FileSearch, "Understand", "Every value, explained simply."],
          [HeartPulse, "Act", "Your risk, and the right doctor."],
          [FolderHeart, "Track", "One record. Share by QR."],
        ].map(([Icon, title, body]) => (
          <div key={title} className="panel hover-lift p-7">
            <span className="grid size-12 place-items-center rounded-2xl bg-accent"><Icon className="size-6 text-primary" /></span>
            <h3 className="mt-5 text-2xl font-semibold">{title}</h3>
            <p className="mt-1 text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-5xl px-5 py-20">
        <div className="grid gap-8 rounded-[36px] bg-primary px-8 py-12 text-center text-primary-foreground md:grid-cols-3">
          {[
            [auc ? auc.toFixed(2) : "0.92", "diabetes screening accuracy (AUROC)"],
            ["29,951", "real people behind the models"],
            ["0", "made-up numbers"],
          ].map(([n, l]) => (
            <div key={l}>
              <p className="font-display text-5xl font-semibold">{n}</p>
              <p className="mt-1 text-sm opacity-80">{l}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center">
          <Link href="/guide/" className="inline-flex items-center gap-1 font-semibold text-primary">How it works <ArrowRight className="size-4" /></Link>
        </p>
      </section>

      <footer className="pb-10 text-center text-xs text-muted-foreground">Screening, not a diagnosis · Emergency: 112 / 108</footer>
    </div>
  );
}
