"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, FolderHeart, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/useAuth";
import { useLang } from "@/lib/strings";
import Asha from "@/components/cliniq/Asha";

const LABEL = { hba1c: ["HbA1c", "%"], glucose: ["Fasting sugar", "mg/dL"], sbp: ["BP (upper)", "mmHg"], dbp: ["BP (lower)", "mmHg"], total_chol: ["Cholesterol", "mg/dL"], hdl: ["HDL", "mg/dL"], triglycerides: ["Triglycerides", "mg/dL"], bmi: ["BMI", "kg/m²"], hemoglobin: ["Haemoglobin", "g/dL"], creatinine: ["Creatinine", "mg/dL"] };
const CARE = { emergency: "bg-red-600 text-white", urgent: "bg-orange-500 text-white", soon: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-100", recheck: "bg-accent text-accent-foreground", routine: "bg-accent text-accent-foreground" };
const LEVEL = { high: "bg-orange-500/15 text-orange-700 dark:text-orange-300", critical: "bg-red-600 text-white", low: "bg-sky-500/15 text-sky-700 dark:text-sky-300", borderline: "bg-amber-500/15 text-amber-700 dark:text-amber-300" };

export default function Record() {
  const { t } = useLang();
  const { user, ready } = useAuth();
  const [items, setItems] = useState(null);
  useEffect(() => {
    if (!ready) return;
    const local = JSON.parse(localStorage.getItem("cliniq-sessions") || "[]");
    const titles = Object.fromEntries(local.map((s) => [s.id, s.title]));
    const req = user ? api("/me/sessions") : api("/records", { method: "POST", body: { ids: local.map((s) => s.id).slice(0, 50) } });
    req.then((list) => setItems(list.map((s) => ({ ...s, title: s.title || titles[s.id] }))))
      .catch(() => setItems([]));
  }, [user, ready]);

  // Trends: values measured in two or more check-ups (newest first in the list).
  const trends = Object.keys(LABEL)
    .map((k) => [k, (items || []).filter((s) => s.values?.[k] !== undefined).map((s) => s.values[k])])
    .filter(([, v]) => v.length >= 2);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-semibold">{t("historyTitle")}</h1>
        </div>
        <div className="flex gap-2">
          {ready && !user && <Link href="/login/?next=/history/" className="btn-ghost" title={t("stored")}>{t("signIn")}</Link>}
          <Link href="/chat/" className="btn-primary"><Plus className="size-4" /> {t("newCheck")}</Link>
        </div>
      </div>

      {trends.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {trends.map(([k, v]) => {
            const d = v[0] - v[1];
            return (
              <div key={k} className="panel p-4">
                <p className="text-xs font-semibold text-muted-foreground">{LABEL[k][0]}</p>
                <p className="mt-1 text-2xl font-extrabold">{v[0]} <span className="text-xs font-semibold text-muted-foreground">{LABEL[k][1]}</span></p>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  {d > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {d === 0 ? "no change" : `${d > 0 ? "+" : ""}${Math.round(d * 10) / 10} since last`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {items === null && <div className="grid place-items-center py-16"><Asha size={56} mood="thinking" bob /></div>}
      {items !== null && items.length === 0 && (
        <div className="panel flex flex-col items-center gap-3 p-10 text-center text-muted-foreground">
          <FolderHeart className="size-8 text-primary" />
          {t("historyEmpty")}
        </div>
      )}
      <div className="space-y-3">
        {(items || []).map((s) => {
          return (
            <Link key={s.id} href={`/chat/?s=${s.id}`} className="panel block space-y-3 p-4 transition hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent">
                  {s.safety && s.safety !== "none" ? <AlertTriangle className="size-5 text-red-500" /> : <FolderHeart className="size-5 text-primary" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{s.title || t("navCheckup")}</p>
                  <p className="text-xs text-muted-foreground">{new Date(s.created || s.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </div>
              {Object.keys(s.values || {}).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(s.values).map(([k, v]) => (
                    <span key={k} className="rounded-full bg-muted px-2.5 py-1 text-[12px] font-semibold">{LABEL[k]?.[0]} {v} <span className="text-muted-foreground">{LABEL[k]?.[1]}</span></span>
                  ))}
                </div>
              )}
              {s.care && <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${CARE[s.care]}`}>{t(`care_${s.care}`)}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
