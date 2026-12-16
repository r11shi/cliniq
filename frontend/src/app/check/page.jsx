"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Check, FileUp, Loader2, Share2, Trash2, Sparkles, FileText } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Safety from "@/components/cliniq/Safety";
import Findings from "@/components/cliniq/Findings";
import RiskTable from "@/components/cliniq/RiskTable";
import Grounded from "@/components/cliniq/Grounded";
import StatePanel from "@/components/cliniq/StatePanel";
import Voice from "@/components/cliniq/Voice";

const STEPS = ["stepAbout", "stepReport", "stepSymptoms", "stepQuestions", "stepResults"];

function Btn({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    outline: "border hover:bg-accent",
    ghost: "hover:bg-accent",
  };
  return (
    <button {...props} className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium disabled:opacity-50 ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

const input = "h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40";

function CheckInner() {
  const { lang, setLang, t } = useLang();
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState(null);
  const [meta, setMeta] = useState(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [about, setAbout] = useState({ age: "", male: null, height_cm: "", weight_kg: "" });
  const [acute, setAcute] = useState([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState({});
  const [manual, setManual] = useState({});
  const [share, setShare] = useState(null);

  const run = useCallback(async (label, fn) => {
    setBusy(label);
    setError("");
    try {
      const out = await fn();
      if (out?.id !== undefined) setView(out);
      return out;
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }, []);

  useEffect(() => {
    api("/meta").then(setMeta).catch(() => {});
    const sid = params.get("s");
    const mode = params.get("mode") === "doctor" ? "doctor" : "patient";
    if (sid) {
      run("load", () => api(`/sessions/${sid}`)).then((v) => {
        if (!v) return;
        if (v.language) setLang(v.language);
        setAcute(v.acute);
        if (v.values.age) setStep(v.assessment?.ready ? 4 : 1);
      });
    } else {
      run("load", () => api("/sessions", { method: "POST", body: { language: localStorage.getItem("cliniq-lang") || "en", mode } })).then((v) => {
        if (v) router.replace(`/check/?s=${v.id}`);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (view && view.language !== lang && view.id) {
      api(`/sessions/${view.id}/profile`, { method: "POST", body: { language: lang } }).then(setView).catch(() => {});
    }
  }, [lang, view]);

  useEffect(() => {
    if (view?.pending_report) setPending(Object.fromEntries(Object.entries(view.pending_report.values).map(([k, v]) => [k, v.value])));
  }, [view?.pending_report]);

  if (!view) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted-foreground">
        {error ? <p>{error}</p> : <Loader2 className="size-6 animate-spin" />}
      </div>
    );
  }

  const sid = view.id;
  const doctor = view.mode === "doctor";
  const features = Object.fromEntries((meta?.features || []).map((f) => [f.key, f]));
  const labFeatures = (meta?.features || []).filter((f) => ["labs", "vitals", "body"].includes(f.group));

  const saveAbout = () =>
    run("about", async () => {
      await api(`/sessions/${sid}/acute`, { method: "POST", body: { keys: acute } });
      return api(`/sessions/${sid}/profile`, {
        method: "POST",
        body: {
          age: about.age ? Number(about.age) : null,
          male: about.male,
          height_cm: about.height_cm ? Number(about.height_cm) : null,
          weight_kg: about.weight_kg ? Number(about.weight_kg) : null,
        },
      });
    }).then((v) => v && setStep(1));

  const upload = (file) => {
    const form = new FormData();
    form.append("file", file);
    run("upload", () => api(`/sessions/${sid}/report`, { method: "POST", form }));
  };

  const confirm = () =>
    run("confirm", () =>
      api(`/sessions/${sid}/report/confirm`, {
        method: "POST",
        body: { values: Object.fromEntries(Object.entries(pending).filter(([, v]) => v !== "" && v !== null).map(([k, v]) => [k, Number(v)])) },
      }),
    ).then((v) => v && setStep(2));

  const saveManual = () =>
    run("manual", () =>
      api(`/sessions/${sid}/profile`, {
        method: "POST",
        body: { values: Object.fromEntries(Object.entries(manual).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])) },
      }),
    ).then((v) => v && setStep(2));

  const send = () =>
    run("message", () => api(`/sessions/${sid}/message`, { method: "POST", body: { text } })).then((v) => {
      if (v) {
        setText("");
        setNote(v.note || "");
      }
    });

  const answer = (key, value) => run("answer", () => api(`/sessions/${sid}/answer`, { method: "POST", body: { key, answer: value } }));
  const summary = () => run("summary", () => api(`/sessions/${sid}/summary`, { method: "POST" }));
  const brief = () => run("brief", () => api(`/sessions/${sid}/brief`, { method: "POST" }));
  const doShare = () => run("share", () => api(`/sessions/${sid}/share`, { method: "POST" })).then((r) => r && setShare(`${window.location.origin}/brief/?t=${r.token}`));
  const remove = () => api(`/sessions/${sid}`, { method: "DELETE" }).then(() => router.push("/"));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button
                  onClick={() => (i <= 1 || view.values.age) && setStep(i)}
                  className={`rounded-full px-3 py-1 ${i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {i + 1}. {t(s)}
                </button>
              </li>
            ))}
          </ol>
          {doctor && <span className="rounded-md bg-emerald-500/15 px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">{t("doctorMode")}</span>}
        </div>

        <Safety safety={view.safety} />
        {error && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        {step === 0 && (
          <section className="space-y-6 rounded-xl border bg-card p-5 animate-fadeUp">
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label={t("age")}>
                <input className={input} type="number" min={18} max={100} value={about.age} onChange={(e) => setAbout({ ...about, age: e.target.value })} />
              </Field>
              <Field label={t("sex")}>
                <div className="flex gap-1">
                  {[[true, t("male")], [false, t("female")]].map(([v, l]) => (
                    <button key={l} onClick={() => setAbout({ ...about, male: v })} className={`h-10 flex-1 rounded-lg border text-sm ${about.male === v ? "border-primary bg-primary/10 text-primary" : ""}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t("height")}>
                <input className={input} type="number" value={about.height_cm} onChange={(e) => setAbout({ ...about, height_cm: e.target.value })} />
              </Field>
              <Field label={t("weight")}>
                <input className={input} type="number" value={about.weight_kg} onChange={(e) => setAbout({ ...about, weight_kg: e.target.value })} />
              </Field>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("emergencyCheck")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(meta?.acute || []).map((a) => {
                  const on = acute.includes(a.key);
                  return (
                    <button
                      key={a.key}
                      onClick={() => setAcute(on ? acute.filter((x) => x !== a.key) : [...acute, a.key])}
                      className={`flex items-center gap-2 rounded-lg border p-2.5 text-left text-sm ${on ? "border-red-500 bg-red-500/10" : "hover:bg-accent"}`}
                    >
                      <span className={`grid size-4 shrink-0 place-items-center rounded border ${on ? "border-red-500 bg-red-500 text-white" : ""}`}>{on && <Check className="size-3" />}</span>
                      {a[lang] || a.en}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end">
              <Btn disabled={!about.age || about.male === null || busy} onClick={saveAbout}>
                {busy === "about" && <Loader2 className="size-4 animate-spin" />} {t("continue")}
              </Btn>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="space-y-5 rounded-xl border bg-card p-5 animate-fadeUp">
            {!view.pending_report ? (
              <>
                <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center hover:bg-accent/50">
                  {busy === "upload" ? <Loader2 className="size-8 animate-spin text-primary" /> : <FileUp className="size-8 text-primary" />}
                  <span className="font-medium">{t("uploadReport")}</span>
                  <span className="max-w-md text-sm text-muted-foreground">{t("uploadHint")}</span>
                  <input type="file" accept=".pdf,.txt,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files[0] && upload(e.target.files[0])} />
                </label>
                <details className="rounded-lg border p-3" open={doctor}>
                  <summary className="cursor-pointer text-sm font-medium">Enter values manually</summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {labFeatures.map((f) => (
                      <Field key={f.key} label={`${f.label}${f.unit ? ` (${f.unit})` : ""}`}>
                        <input className={input} type="number" step="any" min={f.low} max={f.high} value={manual[f.key] ?? ""} onChange={(e) => setManual({ ...manual, [f.key]: e.target.value })} />
                      </Field>
                    ))}
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Btn disabled={busy || !Object.values(manual).some((v) => v !== "")} onClick={saveManual}>{t("continue")}</Btn>
                  </div>
                </details>
                <div className="flex justify-between">
                  <Btn variant="ghost" onClick={() => setStep(0)}>{t("back")}</Btn>
                  <Btn variant="outline" onClick={() => setStep(2)}>{t("noReport")}</Btn>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="font-medium">{t("confirmValues")}</p>
                  <p className="text-xs text-muted-foreground">
                    {view.pending_report.filename} · read by {view.pending_report.method}
                    {view.pending_report.model ? ` (${view.pending_report.model.provider}, ${view.pending_report.model.seconds}s)` : ""}
                  </p>
                </div>
                {Object.keys(view.pending_report.values).length === 0 && <p className="text-sm text-muted-foreground">No supported values were found. Enter them manually instead.</p>}
                <ul className="divide-y rounded-lg border">
                  {Object.entries(view.pending_report.values).map(([k, v]) => (
                    <li key={k} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_140px]">
                      <div>
                        <p className="text-sm font-medium">{features[k]?.label}</p>
                        <p className="font-mono text-xs text-muted-foreground">“{v.line}”</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input className={input} type="number" step="any" value={pending[k] ?? ""} onChange={(e) => setPending({ ...pending, [k]: e.target.value })} />
                        <span className="w-16 text-xs text-muted-foreground">{features[k]?.unit}</span>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between">
                  <Btn variant="ghost" onClick={() => api(`/sessions/${sid}/report/confirm`, { method: "POST", body: { values: {} } }).then(setView)}>{t("back")}</Btn>
                  <Btn onClick={confirm} disabled={busy}>{busy === "confirm" && <Loader2 className="size-4 animate-spin" />} {t("useValues")}</Btn>
                </div>
              </>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4 rounded-xl border bg-card p-5 animate-fadeUp">
            <div>
              <p className="font-medium">{t("describe")}</p>
              <p className="text-sm text-muted-foreground">{t("describeHint")}</p>
            </div>
            <textarea className="min-h-28 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring/40" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex flex-wrap items-center gap-2">
              <Voice onText={(s) => setText((x) => (x ? x + " " : "") + s)} />
              <Btn onClick={send} disabled={!text.trim() || busy}>{busy === "message" && <Loader2 className="size-4 animate-spin" />} {t("send")}</Btn>
            </div>
            {note && <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200">{note}</p>}
            {view.complaint && (
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <p className="whitespace-pre-line">{view.complaint}</p>
                {view.complaint_en && view.language !== "en" && <p className="mt-2 text-xs text-muted-foreground">EN: {view.complaint_en}</p>}
              </div>
            )}
            <div className="flex justify-between">
              <Btn variant="ghost" onClick={() => setStep(1)}>{t("back")}</Btn>
              <Btn onClick={() => setStep(3)}>{t("continue")}</Btn>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4 rounded-xl border bg-card p-5 animate-fadeUp">
            {view.questions.length > 0 ? (
              <>
                <div className="space-y-4">
                  <p className="text-lg font-medium">{view.questions[0].text}</p>
                  <div className="flex flex-wrap gap-2">
                    <Btn onClick={() => answer(view.questions[0].key, true)} disabled={!!busy} className="min-w-24">{t("yes")}</Btn>
                    <Btn variant="outline" onClick={() => answer(view.questions[0].key, false)} disabled={!!busy} className="min-w-24">{t("no")}</Btn>
                    <Btn variant="ghost" onClick={() => answer(view.questions[0].key, null)} disabled={!!busy}>{t("notSure")}</Btn>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("whyAsked")}: −{view.questions[0].information_gain.toFixed(3)} {t("bits")} expected.
                  </p>
                </div>
                {view.questions.length > 1 && (
                  <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    Next candidates:{" "}
                    {view.questions.slice(1).map((q) => `${q.text} (−${q.information_gain.toFixed(3)})`).join(" · ")}
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">{t("noMoreQuestions")}</p>
            )}
            <div className="flex justify-between">
              <Btn variant="ghost" onClick={() => setStep(2)}>{t("back")}</Btn>
              <Btn onClick={() => setStep(4)}>{t("seeResults")}</Btn>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-8 animate-fadeUp">
            <Findings findings={view.findings} guidelines={meta?.guidelines} />
            <RiskTable assessment={view.assessment} />

            <div className="space-y-3 rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-primary" /> {t("explain")}</h3>
                <Btn variant="outline" onClick={summary} disabled={!!busy}>
                  {busy === "summary" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {view.summary ? "↻" : t("explain")}
                </Btn>
              </div>
              {busy === "summary" && <p className="text-sm text-muted-foreground">{t("explaining")}</p>}
              <Grounded result={view.summary} />
            </div>

            <div className="space-y-3 rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-semibold"><FileText className="size-4 text-primary" /> {t("doctorBrief")}</h3>
                <div className="flex gap-2">
                  <Btn variant="outline" onClick={brief} disabled={!!busy}>{busy === "brief" && <Loader2 className="size-4 animate-spin" />} {t("makeBrief")}</Btn>
                  <Btn onClick={doShare} disabled={!!busy}><Share2 className="size-4" /> {t("shareDoctor")}</Btn>
                </div>
              </div>
              <Grounded result={view.brief} sections />
              {share && (
                <div className="flex flex-wrap items-center gap-4 rounded-lg bg-muted/50 p-4">
                  <div className="rounded-lg bg-white p-2"><QRCodeSVG value={share} size={120} /></div>
                  <div className="min-w-0 flex-1 space-y-2 text-sm">
                    <p>Show this code to your doctor, or send the link. It opens a read-only brief where the doctor can add notes.</p>
                    <Link href={share.replace(window.location.origin, "")} className="block truncate font-mono text-xs text-primary">{share}</Link>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <Btn variant="ghost" onClick={() => setStep(3)}>{t("back")}</Btn>
              <Btn variant="ghost" onClick={remove} className="text-destructive"><Trash2 className="size-4" /> {t("deleteData")}</Btn>
            </div>
          </section>
        )}
        <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
      </div>
      <StatePanel view={view} meta={meta} />
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense>
      <CheckInner />
    </Suspense>
  );
}
