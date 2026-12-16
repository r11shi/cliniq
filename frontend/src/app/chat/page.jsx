"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Activity, ArrowUp, Check, FileText, Loader2, Paperclip, Plus, Share2, Sparkles, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Safety from "@/components/cliniq/Safety";
import Findings from "@/components/cliniq/Findings";
import RiskTable from "@/components/cliniq/RiskTable";
import Grounded from "@/components/cliniq/Grounded";
import StatePanel from "@/components/cliniq/StatePanel";
import Voice from "@/components/cliniq/Voice";

const MAX_QUESTIONS = 6;
const MIN_GAIN = 0.02;
const input = "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40";

function Bubble({ role, children, wide }) {
  if (role === "user") {
    return (
      <div className="flex justify-end animate-fadeUp">
        <div className="max-w-[80%] whitespace-pre-line rounded-[20px] rounded-br-md bg-foreground px-4 py-2.5 text-[15px] text-background">{children}</div>
      </div>
    );
  }
  return (
    <div className="flex gap-3 animate-fadeUp">
      <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] border border-border bg-muted">
        <Activity className="size-4 text-emerald-500" />
      </div>
      <div className={`min-w-0 space-y-3 text-[15px] leading-relaxed ${wide ? "flex-1" : "max-w-[85%]"}`}>{children}</div>
    </div>
  );
}

function saveSessionIndex(id, title) {
  const list = JSON.parse(localStorage.getItem("cliniq-sessions") || "[]").filter((s) => s.id !== id);
  list.unshift({ id, title: title?.slice(0, 80) || "", at: new Date().toISOString() });
  localStorage.setItem("cliniq-sessions", JSON.stringify(list.slice(0, 30)));
}

function ChatInner() {
  const { lang, t } = useLang();
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState(null);
  const [meta, setMeta] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({ age: "", male: null, height_cm: "", weight_kg: "", acute: [] });
  const [pending, setPending] = useState({});
  const [share, setShare] = useState(null);
  const [lastModel, setLastModel] = useState(null);
  const fileRef = useRef(null);
  const endRef = useRef(null);
  const viewRef = useRef(null);
  const msgsRef = useRef([]);

  const sid = view?.id;
  const features = Object.fromEntries((meta?.features || []).map((f) => [f.key, f]));

  const setMessages = useCallback((updater) => {
    setMsgs((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      msgsRef.current = next;
      if (viewRef.current?.id) localStorage.setItem(`cliniq-chat-${viewRef.current.id}`, JSON.stringify(next));
      return next;
    });
  }, []);
  const push = useCallback((...items) => setMessages((m) => [...m, ...items]), [setMessages]);
  const update = useCallback((v) => {
    viewRef.current = v;
    setView(v);
    return v;
  }, []);

  // Start or resume a check-up.
  useEffect(() => {
    api("/meta").then(setMeta).catch(() => {});
    const existing = params.get("s");
    const start = existing
      ? api(`/sessions/${existing}`)
      : api("/sessions", { method: "POST", body: { language: localStorage.getItem("cliniq-lang") || "en", mode: params.get("mode") === "doctor" ? "doctor" : "patient" } });
    start
      .then((v) => {
        update(v);
        const saved = JSON.parse(localStorage.getItem(`cliniq-chat-${v.id}`) || "null");
        setMessages(saved || [{ role: "assistant", type: "welcome" }]);
        if (!existing) {
          router.replace(`/chat/?s=${v.id}`);
          saveSessionIndex(v.id, "");
        }
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  // Keep the session language in step with the UI language.
  useEffect(() => {
    if (view?.id && view.language !== lang) {
      api(`/sessions/${view.id}/profile`, { method: "POST", body: { language: lang } }).then(update).catch(() => {});
    }
  }, [lang, view, update]);

  const run = async (label, fn) => {
    setBusy(label);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const has = (type) => msgsRef.current.some((m) => m.type === type);
  const questionsAsked = () => msgsRef.current.filter((m) => m.type === "question").length;

  // The conversation planner: decide what the assistant does next from the engine state.
  const advance = async (v) => {
    if (has("results")) return;
    if (v.values.age === undefined || v.values.male === undefined) {
      if (!has("profile")) push({ role: "assistant", type: "profile" });
      return;
    }
    if (!has("report")) {
      push({ role: "assistant", type: "report" });
      return;
    }
    if (v.pending_report) return;
    const q = v.questions[0];
    const open = msgsRef.current.find((m) => m.type === "question" && m.answer === undefined);
    if (open) return;
    if (q && questionsAsked() < MAX_QUESTIONS && q.information_gain >= MIN_GAIN) {
      push({ role: "assistant", type: "question", q });
      return;
    }
    push({ role: "assistant", type: "results" });
    explain();
  };

  const explain = async () => {
    const id = viewRef.current.id;
    const v = await run("summary", () => api(`/sessions/${id}/summary`, { method: "POST" }));
    if (v) {
      update(v);
      setLastModel(v.summary?.model);
      push({ role: "assistant", type: "summary" });
    } else push({ role: "assistant", type: "note", text: t("aiOffline") });
    push({ role: "assistant", type: "next" });
  };

  const send = async (content) => {
    const body = (content ?? text).trim();
    if (!body || !sid) return;
    setText("");
    push({ role: "user", type: "text", text: body });
    if (!view.complaint) saveSessionIndex(sid, body);
    if (has("results")) {
      const r = await run("ask", () => api(`/sessions/${sid}/ask`, { method: "POST", body: { text: body } }));
      if (r) {
        setLastModel(r.answer.model);
        update({ ...viewRef.current, safety: r.safety });
        push({ role: "assistant", type: "answer", data: r.answer });
      } else push({ role: "assistant", type: "note", text: t("aiOffline") });
      return;
    }
    const v = await run("message", () => api(`/sessions/${sid}/message`, { method: "POST", body: { text: body } }));
    if (!v) return;
    update(v);
    if (v.understood) {
      setLastModel(v.understood.model);
      push({ role: "assistant", type: "understood", data: v.understood });
    } else push({ role: "assistant", type: "note", text: v.note || t("aiOffline") });
    await advance(v);
  };

  const saveProfile = async (index) => {
    const v = await run("profile", async () => {
      await api(`/sessions/${sid}/acute`, { method: "POST", body: { keys: profile.acute } });
      return api(`/sessions/${sid}/profile`, {
        method: "POST",
        body: {
          age: Number(profile.age), male: profile.male,
          height_cm: profile.height_cm ? Number(profile.height_cm) : null,
          weight_kg: profile.weight_kg ? Number(profile.weight_kg) : null,
        },
      });
    });
    if (!v) return;
    update(v);
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, done: { ...profile } } : x)));
    await advance(v);
  };

  const upload = async (file) => {
    if (!has("report")) push({ role: "assistant", type: "report", done: true });
    push({ role: "user", type: "text", text: `📎 ${file.name}` });
    const form = new FormData();
    form.append("file", file);
    const v = await run("upload", () => api(`/sessions/${sid}/report`, { method: "POST", form }));
    if (!v) return;
    update(v);
    setPending(Object.fromEntries(Object.entries(v.pending_report.values).map(([k, x]) => [k, x.value])));
    push({ role: "assistant", type: "confirm", values: v.pending_report.values, meta: { method: v.pending_report.method, model: v.pending_report.model } });
  };

  const confirm = async (index) => {
    const values = Object.fromEntries(Object.entries(pending).filter(([, x]) => x !== "" && x !== null).map(([k, x]) => [k, Number(x)]));
    const v = await run("confirm", () => api(`/sessions/${sid}/report/confirm`, { method: "POST", body: { values } }));
    if (!v) return;
    update(v);
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, done: values } : x)));
    await advance(v);
  };

  const skipReport = async (index) => {
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, done: "skipped" } : x)));
    push({ role: "user", type: "text", text: t("noReport") });
    await advance(viewRef.current);
  };

  const answer = async (index, q, value) => {
    const label = value === true ? t("yes") : value === false ? t("no") : t("notSure");
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, answer: label } : x)));
    const before = viewRef.current.uncertainty_bits;
    const v = await run("answer", () => api(`/sessions/${sid}/answer`, { method: "POST", body: { key: q.key, answer: value } }));
    if (!v) return;
    update(v);
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, delta: before - v.uncertainty_bits } : x)));
    await advance(v);
  };

  const brief = async () => {
    const v = await run("brief", () => api(`/sessions/${sid}/brief`, { method: "POST" }));
    if (v) {
      update(v);
      setLastModel(v.brief?.model);
      push({ role: "assistant", type: "brief" });
    }
  };
  const doShare = async () => {
    const r = await run("share", () => api(`/sessions/${sid}/share`, { method: "POST" }));
    if (r) {
      setShare(`${window.location.origin}/brief/?t=${r.token}`);
      push({ role: "assistant", type: "share" });
    }
  };
  const remove = async () => {
    await api(`/sessions/${sid}`, { method: "DELETE" }).catch(() => {});
    localStorage.removeItem(`cliniq-chat-${sid}`);
    localStorage.setItem("cliniq-sessions", JSON.stringify(JSON.parse(localStorage.getItem("cliniq-sessions") || "[]").filter((s) => s.id !== sid)));
    window.location.href = "/chat/";
  };

  if (!view) {
    return <div className="grid min-h-[60vh] place-items-center text-muted-foreground">{error || <Loader2 className="size-6 animate-spin" />}</div>;
  }

  const render = (m, i) => {
    switch (m.type) {
      case "welcome":
        return (
          <div key={i} className="space-y-6 py-6 text-center animate-fadeUp">
            <div className="mx-auto grid size-14 place-items-center rounded-[18px] border border-border bg-muted shadow-[0_0_40px_rgba(16,185,129,0.15)]">
              <Activity className="size-7 text-emerald-500" />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight">{t("hello")}</h1>
              <p className="mx-auto max-w-xl text-[15px] text-muted-foreground">{t("helloSub")}</p>
            </div>
            {msgs.length === 1 && (
              <div className="mx-auto grid max-w-2xl gap-3 text-left sm:grid-cols-2">
                {["s1", "s2", "s3", "s4"].map((k) => (
                  <button key={k} onClick={() => (k === "s4" ? fileRef.current?.click() : send(t(k)))} className="panel p-4 text-[14px] font-semibold transition hover:bg-muted">
                    {t(k)}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      case "text":
        return <Bubble key={i} role={m.role}>{m.text}</Bubble>;
      case "note":
        return <Bubble key={i} role="assistant"><p className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">{m.text}</p></Bubble>;
      case "understood": {
        const d = m.data;
        const chips = [
          ...Object.entries(d.values).map(([k, x]) => `${features[k]?.label || k}: ${x} ${features[k]?.unit || ""}`),
          ...Object.entries(d.answers).map(([k, x]) => `${features[k]?.label || k}: ${x ? "yes" : "no"}`),
          ...d.symptoms,
          ...(d.duration ? [`⏱ ${d.duration}`] : []),
        ];
        return (
          <Bubble key={i} role="assistant">
            <p className="label-caps">{t("understood")}</p>
            {chips.length ? <div className="flex flex-wrap gap-1.5">{chips.map((c) => <span key={c} className="chip">{c}</span>)}</div> : <p className="text-muted-foreground">{t("nothingExtracted")}</p>}
            {lang !== "en" && d.english && <p className="text-xs text-muted-foreground">EN: {d.english}</p>}
          </Bubble>
        );
      }
      case "profile":
        return (
          <Bubble key={i} role="assistant" wide>
            <p>{t("needProfile")}</p>
            {m.done ? (
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">{t("age")}: {m.done.age}</span>
                <span className="chip">{m.done.male ? t("male") : t("female")}</span>
                {m.done.height_cm && <span className="chip">{m.done.height_cm} cm</span>}
                {m.done.weight_kg && <span className="chip">{m.done.weight_kg} kg</span>}
              </div>
            ) : (
              <div className="panel space-y-4 p-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <label className="space-y-1 text-xs font-medium">{t("age")}<input className={input} type="number" min={18} max={100} value={profile.age} onChange={(e) => setProfile({ ...profile, age: e.target.value })} /></label>
                  <div className="space-y-1 text-xs font-medium">{t("sex")}
                    <div className="flex gap-1">
                      {[[true, t("male")], [false, t("female")]].map(([v, l]) => (
                        <button key={l} onClick={() => setProfile({ ...profile, male: v })} className={`h-10 flex-1 rounded-xl border text-sm ${profile.male === v ? "border-foreground bg-foreground text-background" : "border-border"}`}>{l}</button>
                      ))}
                    </div>
                  </div>
                  <label className="space-y-1 text-xs font-medium">{t("height")}<input className={input} type="number" value={profile.height_cm} onChange={(e) => setProfile({ ...profile, height_cm: e.target.value })} /></label>
                  <label className="space-y-1 text-xs font-medium">{t("weight")}<input className={input} type="number" value={profile.weight_kg} onChange={(e) => setProfile({ ...profile, weight_kg: e.target.value })} /></label>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-medium">{t("emergencyCheck")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(meta?.acute || []).map((a) => {
                      const on = profile.acute.includes(a.key);
                      return (
                        <button key={a.key} onClick={() => setProfile({ ...profile, acute: on ? profile.acute.filter((x) => x !== a.key) : [...profile.acute, a.key] })}
                          className={`rounded-full border px-3 py-1 text-[12px] ${on ? "border-red-500 bg-red-500/15 text-red-300" : "border-border text-muted-foreground hover:text-foreground"}`}>
                          {a[lang] || a.en}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button className="btn-primary" disabled={!profile.age || profile.age < 18 || profile.male === null || !!busy} onClick={() => saveProfile(i)}>
                    {busy === "profile" && <Loader2 className="size-4 animate-spin" />} {t("save")}
                  </button>
                </div>
              </div>
            )}
          </Bubble>
        );
      case "report":
        return (
          <Bubble key={i} role="assistant">
            <p>{t("reportAsk")}</p>
            {!m.done && (
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" onClick={() => fileRef.current?.click()} disabled={!!busy}><Paperclip className="size-4" /> {t("upload")}</button>
                <button className="btn-ghost" onClick={() => skipReport(i)} disabled={!!busy}>{t("noReport")}</button>
              </div>
            )}
          </Bubble>
        );
      case "confirm": {
        const entries = Object.entries(m.values);
        return (
          <Bubble key={i} role="assistant" wide>
            <p>{entries.length ? t("confirmValues") : t("noValuesFound")}</p>
            <div className="panel divide-y divide-border">
              {entries.map(([k, x]) => (
                <div key={k} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_150px]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{features[k]?.label}</p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">“{x.line}”</p>
                  </div>
                  {m.done ? (
                    <span className="text-right font-mono text-sm">{m.done[k]} {features[k]?.unit}</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input className={input} type="number" step="any" value={pending[k] ?? ""} onChange={(e) => setPending({ ...pending, [k]: e.target.value })} />
                      <span className="w-14 text-[11px] text-muted-foreground">{features[k]?.unit}</span>
                    </div>
                  )}
                </div>
              ))}
              <p className="px-3 py-2 text-[11px] text-muted-foreground">Read by {m.meta.method}{m.meta.model ? ` · ${m.meta.model.model}` : ""}</p>
            </div>
            {!m.done && (
              <div className="flex gap-2">
                <button className="btn-primary" onClick={() => confirm(i)} disabled={!!busy}>{busy === "confirm" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {t("useValues")}</button>
                <button className="btn-ghost" onClick={() => fileRef.current?.click()} disabled={!!busy}>{t("upload")}</button>
              </div>
            )}
          </Bubble>
        );
      }
      case "question":
        return (
          <Bubble key={i} role="assistant">
            <p className="label-caps">{t("questionIntro")}</p>
            <p className="text-[17px] font-semibold">{m.q.text}</p>
            {m.answer === undefined ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary min-w-20" onClick={() => answer(i, m.q, true)} disabled={!!busy}>{t("yes")}</button>
                  <button className="btn-ghost min-w-20" onClick={() => answer(i, m.q, false)} disabled={!!busy}>{t("no")}</button>
                  <button className="btn-ghost" onClick={() => answer(i, m.q, null)} disabled={!!busy}>{t("notSure")}</button>
                </div>
                <p className="text-[11px] text-muted-foreground">{t("whyAsked")} (−{m.q.information_gain.toFixed(2)} {t("bits")})</p>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <span className="chip">{m.answer}</span>
                {m.delta !== undefined && <span className="text-[11px] text-emerald-500">−{Math.max(0, m.delta).toFixed(2)} {t("bits")}</span>}
              </div>
            )}
          </Bubble>
        );
      case "results":
        return (
          <Bubble key={i} role="assistant" wide>
            <p className="text-lg font-bold">{t("resultsIntro")}</p>
            <Findings findings={view.findings} guidelines={meta?.guidelines} />
            <RiskTable assessment={view.assessment} />
          </Bubble>
        );
      case "summary":
        return (
          <Bubble key={i} role="assistant" wide>
            <div className="panel space-y-3 p-4">
              <p className="flex items-center gap-2 font-bold"><Sparkles className="size-4 text-emerald-500" /> {t("explainTitle")}</p>
              <Grounded result={view.summary} />
            </div>
          </Bubble>
        );
      case "answer":
        return (
          <Bubble key={i} role="assistant" wide>
            <Grounded result={m.data} />
          </Bubble>
        );
      case "next":
        return (
          <Bubble key={i} role="assistant">
            <p>{t("askMore")}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={brief} disabled={!!busy}>{busy === "brief" ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />} {t("makeBrief")}</button>
              <button className="btn-ghost" onClick={doShare} disabled={!!busy}><Share2 className="size-4" /> {t("shareDoctor")}</button>
            </div>
          </Bubble>
        );
      case "brief":
        return (
          <Bubble key={i} role="assistant" wide>
            <div className="panel space-y-3 p-4">
              <p className="flex items-center gap-2 font-bold"><FileText className="size-4 text-emerald-500" /> {t("briefTitle")}</p>
              <Grounded result={view.brief} sections />
            </div>
          </Bubble>
        );
      case "share":
        return (
          <Bubble key={i} role="assistant" wide>
            {share && (
              <div className="panel flex flex-wrap items-center gap-4 p-4">
                <div className="rounded-xl bg-white p-2"><QRCodeSVG value={share} size={116} /></div>
                <div className="min-w-0 flex-1 space-y-2 text-sm">
                  <p>{t("shareText")}</p>
                  <Link href={share.replace(window.location.origin, "")} className="block truncate font-mono text-xs text-emerald-500">{share}</Link>
                </div>
              </div>
            )}
          </Bubble>
        );
      default:
        return null;
    }
  };

  const grounding = view.summary?.grounding_rate;
  const engine = [
    ["Red-flag rules", view.safety.level === "none" ? "no flags" : view.safety.level, view.safety.level !== "none"],
    ["Report reader", `${Object.values(view.values).filter((v) => v.source === "report").length} values`],
    ["Risk models (NHANES)", view.assessment.ready ? "5 calibrated" : "needs age & sex"],
    ["Question selector", `${msgs.filter((m) => m.type === "question").length} asked`],
    ["Language model", lastModel ? `${lastModel.model} · ${lastModel.seconds}s` : "—"],
    ["Grounding check", grounding !== undefined && grounding !== null ? `${Math.round(grounding * 100)}% kept` : "—"],
  ];

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[1fr_300px]">
      <div className="flex min-h-[calc(100vh-8rem)] min-w-0 flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="size-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
            <span className="font-semibold">ClinIQ</span>
            <span className="text-muted-foreground">· {view.mode === "doctor" ? "doctor mode" : "visit prep"}</span>
          </div>
          <div className="flex gap-1">
            <button onClick={() => (window.location.href = "/chat/")} className="btn-ghost h-8 px-3 text-xs"><Plus className="size-3.5" /> {t("newCheck")}</button>
            <button onClick={remove} title={t("deleteData")} className="btn-ghost h-8 px-2.5 text-xs text-red-400"><Trash2 className="size-3.5" /></button>
          </div>
        </div>
        {view.safety.level !== "none" && <div className="sticky top-14 z-20 mb-3 lg:top-2"><Safety safety={view.safety} /></div>}
        <div className="flex-1 space-y-5 pb-4">
          {msgs.map(render)}
          {busy && busy !== "profile" && (
            <Bubble role="assistant">
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> {busy === "upload" ? t("reading") : busy === "summary" ? t("explaining") : "…"}
              </span>
            </Bubble>
          )}
          {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
          <div ref={endRef} className="scroll-mb-44 lg:scroll-mb-28" />
        </div>
        <div className="sticky bottom-16 z-20 lg:bottom-4">
          <div className="flex items-end gap-2 rounded-[22px] border border-border bg-card/95 p-2 shadow-2xl backdrop-blur">
            <button onClick={() => fileRef.current?.click()} title={t("attach")} className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"><Paperclip className="size-5" /></button>
            <textarea
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={t("placeholder")}
              className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[15px] outline-none"
            />
            <Voice onText={(s) => setText((x) => (x ? x + " " : "") + s)} />
            <button onClick={() => send()} disabled={!text.trim() || !!busy} className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground text-background disabled:opacity-30"><ArrowUp className="size-5" /></button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{t("disclaimer")}</p>
        </div>
        <input ref={fileRef} type="file" accept=".pdf,.txt,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ""; }} />
      </div>
      <div className="hidden space-y-4 xl:block">
        <StatePanel view={view} meta={meta} />
        <div className="panel space-y-2 p-4">
          <p className="label-caps">{t("pipeline")}</p>
          {engine.map(([name, value, alert]) => (
            <div key={name} className="flex items-center justify-between gap-2 text-[13px]">
              <span className="flex items-center gap-2"><span className={`size-1.5 rounded-full ${alert ? "bg-red-500" : "bg-emerald-500"}`} />{name}</span>
              <span className="truncate text-right font-mono text-[11px] text-muted-foreground">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatInner />
    </Suspense>
  );
}
