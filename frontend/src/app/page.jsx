"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, FileText, Languages, ListChecks, MessageSquareHeart, Quote, ShieldAlert, Stethoscope } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";

const LANGS = [["en", "EN"], ["hi", "हिं"], ["mr", "मरा"]];

export default function Landing() {
  const { lang, setLang } = useLang();
  const [risk, setRisk] = useState(null);
  useEffect(() => {
    api("/evidence").then((e) => setRisk(e["risk-models/nhanes-temporal.json"])).catch(() => {});
  }, []);
  const auc = (k) => risk?.conditions?.[k]?.test?.full?.cliniq?.auroc;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),transparent_60%)]" />
      <header className="relative mx-auto flex max-w-6xl items-center gap-4 px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5 font-bold">
          <span className="grid size-9 place-items-center rounded-[11px] bg-white"><Activity className="size-5 text-black" strokeWidth={2.2} /></span>
          ClinIQ
        </Link>
        <nav className="ml-8 hidden gap-6 text-sm text-zinc-400 md:flex">
          <a href="#how" className="hover:text-white">How it works</a>
          <a href="#trust" className="hover:text-white">Why trust it</a>
          <Link href="/evidence/" className="hover:text-white">Evidence</Link>
          <Link href="/doctor/" className="hover:text-white">For doctors</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden rounded-full border border-zinc-800 p-0.5 sm:flex">
            {LANGS.map(([c, l]) => (
              <button key={c} onClick={() => setLang(c)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${lang === c ? "bg-white text-black" : "text-zinc-400"}`}>{l}</button>
            ))}
          </div>
          <Link href="/chat/" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-black">Start check-up</Link>
        </div>
      </header>

      <section className="relative mx-auto max-w-5xl px-6 pb-16 pt-16 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-300">
          <span className="size-1.5 rounded-full bg-emerald-400" /> MedGemma · Gemini · NHANES-trained ML
        </span>
        <h1 className="mt-8 text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
          Understand your report.
          <br />
          <span className="text-zinc-500">Walk in prepared.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-400">
          Your blood test report arrives before your doctor visit, and the consultation lasts a few minutes. ClinIQ is a chat assistant, in English, हिन्दी or मराठी, that
          reads your report, checks for warning signs, asks what a doctor would ask, and hands your doctor a one-page brief where every line is traceable.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/chat/" className="inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-4 font-semibold text-black transition active:scale-95">
            Start a check-up <ArrowUpRight className="size-4" />
          </Link>
          <Link href="/doctor/" className="inline-flex items-center gap-2 rounded-2xl bg-zinc-900 px-7 py-4 font-semibold text-white ring-1 ring-zinc-800">
            <Stethoscope className="size-4" /> I&apos;m a doctor
          </Link>
        </div>
        <div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-zinc-800 bg-zinc-800 sm:grid-cols-4">
          {[
            ["17,961", "real adults the risk models learned from"],
            [auc("diabetes") ? auc("diabetes").toFixed(2) : "…", "diabetes AUROC on a later, unseen survey cycle"],
            ["3", "languages, with voice input"],
            ["0", "unsourced sentences shown: each one cites your data or a guideline"],
          ].map(([n, l]) => (
            <div key={l} className="bg-zinc-950 px-5 py-6 text-left">
              <p className="text-3xl font-bold tracking-tight">{n}</p>
              <p className="mt-1 text-xs leading-snug text-zinc-500">{l}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-16">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-400">How a check-up works</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight">A five-minute conversation before a five-minute consultation.</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            [MessageSquareHeart, "1 · Tell it what's wrong", "Type or speak in your language. It pulls out symptoms, readings and history, and shows you what it understood."],
            [FileText, "2 · Share your report", "Upload a PDF or photo. Every value it reads is shown with the exact line from your report, and you confirm it."],
            [ShieldAlert, "3 · Warning signs first", "Stroke, heart-attack and breathing red flags are checked by fixed rules on your own words. This works even if every AI is down."],
            [ListChecks, "4 · Only the questions that matter", "Each question is picked because it reduces uncertainty the most. Usually 3 to 6, not 40."],
            [Languages, "5 · Explained simply", "What is high, what is borderline, and how common five conditions are for people like you, in plain words."],
            [Stethoscope, "6 · A brief for your doctor", "A SOAP-format page with a QR code. Your doctor can check every line against its source and add notes."],
          ].map(([Icon, title, body]) => (
            <div key={title} className="rounded-[24px] border border-zinc-800 bg-zinc-950 p-6">
              <Icon className="size-5 text-emerald-400" />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="trust" className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-10 rounded-[28px] border border-zinc-800 bg-zinc-950 p-8 md:grid-cols-[1fr_1.2fr] md:p-12">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-400">Why you can trust it</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">AI reads and writes. It never decides the numbers.</h2>
            <p className="mt-4 text-zinc-400">
              Each part does the job it is reliable at. Language models understand your words and explain results. Statistical models trained on real survey data produce the
              estimates. Fixed rules handle emergencies. A verifier removes any AI sentence that cannot be traced to your data.
            </p>
            <Link href="/evidence/" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-emerald-400">See every benchmark result <ArrowUpRight className="size-4" /></Link>
          </div>
          <div className="space-y-3">
            {[
              ["Gemini / Gemma", "Understands Hindi, Marathi and English, and writes explanations"],
              ["MedGemma 2", "Reads lab report photos and drafts the clinical brief"],
              ["Calibrated ML", "Trained on NHANES 2013–16, tested on 2017–18. Says “uncertain” when unsure"],
              ["Red-flag rules", "Independent of every model. Can only raise the alarm, never lower it"],
              ["Grounding verifier", "Drops sentences with no citation, invented numbers, doses or diagnoses"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start gap-4 rounded-2xl border border-zinc-800 bg-black p-4">
                <Quote className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold">{k}</p>
                  <p className="text-sm text-zinc-400">{v}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-xs text-zinc-500">
        ClinIQ prepares you for a doctor visit. It does not diagnose or prescribe. In an emergency call 112 or 108. Major Project I · 2026–27.
      </footer>
    </div>
  );
}
