"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Printer } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Safety from "@/components/cliniq/Safety";
import Findings from "@/components/cliniq/Findings";
import RiskTable from "@/components/cliniq/RiskTable";
import CareCard from "@/components/cliniq/CareCard";
import Grounded from "@/components/cliniq/Grounded";
import StatePanel from "@/components/cliniq/StatePanel";

function BriefInner() {
  const { t } = useLang();
  const token = useSearchParams().get("t");
  const [view, setView] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [author, setAuthor] = useState("");

  useEffect(() => {
    api("/meta").then(setMeta).catch(() => {});
    if (token) api(`/shared/${token}`).then(setView).catch((e) => setError(e.message));
  }, [token]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!view) return <div className="grid min-h-[40vh] place-items-center"><Loader2 className="size-6 animate-spin" /></div>;

  const v = view.values;
  const addNote = () =>
    api(`/shared/${token}/note`, { method: "POST", body: { text: note, author: author || "Clinician" } }).then((r) => {
      setView({ ...view, notes: r.notes });
      setNote("");
    });

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">ClinIQ health summary for clinician</p>
            <h1 className="text-2xl font-semibold">
              {v.age ? `${v.age.value}-year-old ` : ""}{v.male ? (v.male.value ? "man" : "woman") : "patient"}
            </h1>
            <p className="text-xs text-muted-foreground">Created {new Date(view.created).toLocaleString()} · patient language: {view.language}</p>
          </div>
          <button onClick={() => window.print()} className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm print:hidden">
            <Printer className="size-4" /> {t("printBrief")}
          </button>
        </div>
        <Safety safety={view.safety} />
        {view.complaint && (
          <section className="panel p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Patient&apos;s own words</p>
            <p className="mt-1 whitespace-pre-line">{view.complaint}</p>
            {view.complaint_en && view.language !== "en" && <p className="mt-2 text-muted-foreground">Translation: {view.complaint_en}</p>}
          </section>
        )}
        {view.brief ? (
          <section className="panel p-5">
            <Grounded result={view.brief} sections />
          </section>
        ) : (
          <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">No AI-written brief was generated. The structured data below comes straight from the engine.</p>
        )}
        <Findings findings={view.findings} guidelines={meta?.guidelines} />
        <CareCard care={view.care} />
        <RiskTable assessment={view.assessment} detailed />
        <section className="space-y-3 panel p-5 print:hidden">
          <h3 className="font-semibold">Clinician notes</h3>
          {view.notes.map((n, i) => (
            <div key={i} className="rounded-lg bg-muted/60 p-3 text-sm">
              <p className="whitespace-pre-line">{n.text}</p>
              <p className="mt-1 text-xs text-muted-foreground">{n.author} · {new Date(n.at).toLocaleString()}</p>
            </div>
          ))}
          <input className="h-10 w-full rounded-lg border bg-background px-3 text-sm" placeholder="Your name (optional)" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <textarea className="min-h-20 w-full rounded-lg border bg-background p-3 text-sm" placeholder="Note for the patient's record" value={note} onChange={(e) => setNote(e.target.value)} />
          <button disabled={!note.trim()} onClick={addNote} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">Add note</button>
        </section>
        <section className="space-y-2 text-sm">
          <h3 className="font-semibold">{t("sources")}</h3>
          <ol className="space-y-1 text-xs text-muted-foreground">
            {view.evidence.map((e) => (
              <li key={e.id}><span className="font-mono">{e.id}</span> [{e.source}] {e.text}</li>
            ))}
          </ol>
        </section>
      </div>
      <StatePanel view={view} meta={meta} />
    </div>
  );
}

export default function BriefPage() {
  return (
    <Suspense>
      <BriefInner />
    </Suspense>
  );
}
