"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowUp, Check, FileText, Loader2, Paperclip, Plus, Share2, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Safety from "@/components/cliniq/Safety";
import Findings from "@/components/cliniq/Findings";
import RiskTable from "@/components/cliniq/RiskTable";
import Grounded from "@/components/cliniq/Grounded";
import CareCard from "@/components/cliniq/CareCard";
import Voice from "@/components/cliniq/Voice";
import Asha from "@/components/cliniq/Asha";

const MAX_QUESTIONS = 6;
const MIN_GAIN = 0.02;
const input = "field";

function Bubble({ role, children, wide, mood }) {
  if (role === "user") {
    return (
      <div className="flex justify-end animate-fadeUp">
        <div className="max-w-[82%] whitespace-pre-line rounded-[22px] rounded-br-lg bg-primary px-4 py-2.5 text-[15px] text-primary-foreground">{children}</div>
      </div>
    );
  }
  return (
    <div className="flex gap-2 animate-fadeUp">
      <div className="w-8 shrink-0 pt-1"><Asha size={32} mood={mood} /></div>
      <div className={`min-w-0 space-y-3 rounded-[24px] rounded-tl-lg bg-card px-4 py-3.5 text-[15px] leading-relaxed shadow-[0_1px_2px_rgba(13,31,25,0.05)] ${wide ? "flex-1" : "max-w-[85%]"}`}>{children}</div>
    </div>
  );
}

function Typing({ label }) {
  return (
    <div className="flex items-center gap-2 animate-fadeUp">
      <Asha size={32} mood="thinking" />
      <div className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-3 text-sm text-muted-foreground">
        <span className="flex gap-1"><span className="typing-dot" /><span className="typing-dot [animation-delay:.15s]" /><span className="typing-dot [animation-delay:.3s]" /></span>
        {label}
      </div>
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
  const [usage, setUsage] = useState(null);
  useEffect(() => {
    if (!busy) api("/usage").then(setUsage).catch(() => {});
  }, [busy]);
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
    return <div className="grid h-full place-items-center text-muted-foreground">{error || <Asha size={56} mood="thinking" bob />}</div>;
  }

  const render = (m, i) => {
    switch (m.type) {
      case "welcome":
        return (
          <div key={i} className="flex flex-col items-center gap-4 pb-4 pt-[8vh] text-center animate-fadeUp">
            <Asha size={88} bob />
            <div className="space-y-1.5">
              <h1 className="text-4xl font-semibold">{t("hello")}</h1>
              <p className="text-muted-foreground">{t("helloSub")}</p>
            </div>
            {msgs.length === 1 && (
              <div className="flex max-w-lg flex-wrap justify-center gap-2 pt-2">
                {["s4", "s1", "s2", "s3"].map((k) => (
                  <button key={k} onClick={() => (k === "s4" ? fileRef.current?.click() : send(t(k)))}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${k === "s4" ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>
                    {k === "s4" && <Paperclip className="size-4" />}{t(k)}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      case "text":
        return <Bubble key={i} role={m.role}>{m.text}</Bubble>;
      case "note":
        return <Bubble key={i} role="assistant" mood="thinking"><p className="text-muted-foreground">{m.text}</p></Bubble>;
      case "understood": {
        const d = m.data;
        const chips = [
          ...Object.entries(d.values).map(([k, x]) => `${features[k]?.label || k} ${x}`),
          ...Object.entries(d.answers).map(([k, x]) => `${features[k]?.label || k}: ${x ? t("yes") : t("no")}`),
          ...d.symptoms,
          ...(d.duration ? [d.duration] : []),
        ];
        if (!chips.length) return null;
        return (
          <Bubble key={i} role="assistant">
            <div className="flex flex-wrap gap-1.5">{chips.map((c) => <span key={c} className="chip">{c}</span>)}</div>
          </Bubble>
        );
      }
      case "profile":
        return (
          <Bubble key={i} role="assistant" wide>
            <p className="font-semibold">{t("needProfile")}</p>
            {m.done ? (
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">{m.done.age} {t("age").toLowerCase()}</span>
                <span className="chip">{m.done.male ? t("male") : t("female")}</span>
                {m.done.height_cm && <span className="chip">{m.done.height_cm} cm</span>}
                {m.done.weight_kg && <span className="chip">{m.done.weight_kg} kg</span>}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <input className="field" placeholder={t("age")} type="number" inputMode="numeric" min={18} max={100} value={profile.age} onChange={(e) => setProfile({ ...profile, age: e.target.value })} />
                  <div className="flex gap-1 rounded-2xl bg-muted p-1">
                    {[[true, t("male")], [false, t("female")]].map(([v, l]) => (
                      <button key={l} onClick={() => setProfile({ ...profile, male: v })} className={`flex-1 rounded-xl text-sm font-semibold transition ${profile.male === v ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{l}</button>
                    ))}
                  </div>
                  <input className="field" placeholder={t("height")} type="number" inputMode="numeric" value={profile.height_cm} onChange={(e) => setProfile({ ...profile, height_cm: e.target.value })} />
                  <input className="field" placeholder={t("weight")} type="number" inputMode="numeric" value={profile.weight_kg} onChange={(e) => setProfile({ ...profile, weight_kg: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-semibold">{t("emergencyCheck")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(meta?.acute || []).map((a) => {
                      const on = profile.acute.includes(a.key);
                      return (
                        <button key={a.key} onClick={() => setProfile({ ...profile, acute: on ? profile.acute.filter((x) => x !== a.key) : [...profile.acute, a.key] })}
                          className={`rounded-full px-3 py-1.5 text-[13px] transition ${on ? "bg-red-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                          {a[lang] || a.en}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button className="btn-primary w-full sm:w-auto" disabled={!profile.age || profile.age < 18 || profile.male === null || !!busy} onClick={() => saveProfile(i)}>
                  {busy === "profile" && <Loader2 className="size-4 animate-spin" />} {t("save")}
                </button>
              </div>
            )}
          </Bubble>
        );
      case "report":
        return (
          <Bubble key={i} role="assistant">
            <p>{t("reportAsk")}</p>
            {!m.done && (
              <div className="flex gap-2">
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
            <p className="font-semibold">{entries.length ? t("confirmValues") : t("noValuesFound")}</p>
            <div className="divide-y divide-border">
              {entries.map(([k, x]) => (
                <div key={k} className="flex items-center gap-3 py-2" title={x.line}>
                  <span className="min-w-0 flex-1 truncate text-[15px]">{features[k]?.label}</span>
                  {m.done ? (
                    <span className="font-semibold tabular-nums">{m.done[k]} <span className="text-sm font-normal text-muted-foreground">{features[k]?.unit}</span></span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input className="field h-10 w-24 text-right" type="number" step="any" value={pending[k] ?? ""} onChange={(e) => setPending({ ...pending, [k]: e.target.value })} />
                      <span className="w-12 text-xs text-muted-foreground">{features[k]?.unit}</span>
                    </div>
                  )}
                </div>
              ))}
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
            <p className="text-[17px] font-semibold leading-snug">{m.q.text}</p>
            {m.answer === undefined ? (
              <div className="flex gap-2">
                <button className="btn-primary min-w-20" onClick={() => answer(i, m.q, true)} disabled={!!busy}>{t("yes")}</button>
                <button className="btn-ghost min-w-20" onClick={() => answer(i, m.q, false)} disabled={!!busy}>{t("no")}</button>
                <button className="btn-ghost" onClick={() => answer(i, m.q, null)} disabled={!!busy}>{t("notSure")}</button>
              </div>
            ) : (
              <span className="chip">{m.answer}</span>
            )}
          </Bubble>
        );
      case "results":
        return (
          <Bubble key={i} role="assistant" wide mood={view.safety.level !== "none" ? "concerned" : "happy"}>
            <h2 className="text-2xl font-semibold">{t("resultsIntro")}</h2>
            <CareCard care={view.care} />
            <Findings findings={view.findings.filter((f) => f.level !== "normal")} guidelines={meta?.guidelines} />
            <RiskTable assessment={view.assessment} />
          </Bubble>
        );
      case "summary":
        return (
          <Bubble key={i} role="assistant" wide>
            <h3 className="text-lg font-semibold">{t("explainTitle")}</h3>
            <Grounded result={view.summary} />
          </Bubble>
        );
      case "answer":
        return <Bubble key={i} role="assistant" wide><Grounded result={m.data} /></Bubble>;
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
          <Bubble key={i} role="assistant" wide mood="celebrate">
            <h3 className="text-lg font-semibold">{t("briefTitle")}</h3>
            <Grounded result={view.brief} sections />
          </Bubble>
        );
      case "share":
        return (
          <Bubble key={i} role="assistant" mood="celebrate">
            {share && (
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-white p-2"><QRCodeSVG value={share} size={104} /></div>
                <div className="min-w-0 space-y-1.5">
                  <p className="font-semibold">{t("shareText")}</p>
                  <Link href={share.replace(window.location.origin, "")} className="text-sm font-semibold text-primary">Open ↗</Link>
                </div>
              </div>
            )}
          </Bubble>
        );
      default:
        return null;
    }
  };

  const reportDone = msgs.some((m) => (m.type === "report" && m.done) || (m.type === "confirm" && m.done));
  const done = [
    view.values.age !== undefined && view.values.male !== undefined,
    reportDone,
    has("results"),
    msgs.some((m) => m.type === "summary" || m.type === "next"),
    msgs.some((m) => m.type === "brief" || m.type === "share"),
  ].filter(Boolean).length;
  const mood = view.safety.level !== "none" ? "concerned" : busy ? "thinking" : "happy";
  const started = msgs.length > 1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {started && (
        <div className="shrink-0 border-b border-border/60 bg-background/80 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-2.5">
            <Asha size={34} mood={mood} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-semibold leading-none">Asha</p>
              <div className="mt-1.5 h-1 w-28 rounded-full bg-muted"><div className="h-1 rounded-full bg-primary transition-all duration-700" style={{ width: `${(done / 5) * 100}%` }} /></div>
            </div>
            {usage && (
              <span title={t("aiLeftHint")} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${usage.limit - usage.used <= 5 ? "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-100" : "bg-muted text-muted-foreground"}`}>
                ✦ {t("aiLeft").replace("{n}", Math.max(0, usage.limit - usage.used))}
              </span>
            )}
            <button onClick={() => (window.location.href = "/chat/")} title={t("newCheck")} className="grid size-9 place-items-center rounded-full hover:bg-muted"><Plus className="size-4" /></button>
            <button onClick={remove} title={t("deleteData")} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-red-500/10 hover:text-red-600"><Trash2 className="size-4" /></button>
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-4 px-4 py-5">
          {view.safety.level !== "none" && <Safety safety={view.safety} />}
          {msgs.map((m, i) => {
            const node = render(m, i);
            const prev = msgs[i - 1];
            if (node && m.role === "assistant" && prev?.role === "assistant" && prev.type !== "welcome") {
              return <div key={i} className="[&>div>div:first-child>span]:invisible">{node}</div>;
            }
            return node;
          })}
          {busy && busy !== "profile" && <Typing label={busy === "upload" ? t("reading") : busy === "summary" ? t("explaining") : ""} />}
          {error && <p className="rounded-2xl bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div ref={endRef} />
        </div>
      </div>
      <div className="shrink-0 px-4 pb-3 pt-2">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-end gap-1 rounded-[28px] bg-card p-1.5 shadow-[0_8px_30px_-12px_rgba(13,31,25,0.28)] ring-1 ring-border">
            <button onClick={() => fileRef.current?.click()} title={t("attach")} className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Paperclip className="size-5" /></button>
            <textarea
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={t("placeholder")}
              className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] leading-5 outline-none placeholder:text-muted-foreground"
            />
            <Voice onText={(s) => setText((x) => (x ? x + " " : "") + s)} />
            <button onClick={() => send()} disabled={!text.trim() || !!busy} title="Send" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition disabled:opacity-30"><ArrowUp className="size-5" /></button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{t("disclaimer")}</p>
        </div>
        <input ref={fileRef} type="file" accept=".pdf,.txt,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ""; }} />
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
