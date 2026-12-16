"use client";

import { useLang } from "@/lib/strings";

const SRC = { report: "bg-sky-500/15 text-sky-700 dark:text-sky-300", patient: "bg-violet-500/15 text-violet-700 dark:text-violet-300", clinician: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" };

export default function StatePanel({ view, meta }) {
  const { t } = useLang();
  if (!view) return null;
  const features = Object.fromEntries((meta?.features || []).map((f) => [f.key, f]));
  const entries = Object.entries(view.values);
  const a = view.assessment;
  return (
    <aside className="space-y-4 rounded-xl border bg-card p-4 text-sm lg:sticky lg:top-20">
      <h3 className="font-semibold">{t("clinicalState")}</h3>
      {a?.ready && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("uncertainty")}</span>
            <span className="font-mono">{view.uncertainty_bits?.toFixed(2)} {t("bits")}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted">
            <div className="h-1.5 rounded-full bg-amber-500 transition-all duration-500" style={{ width: `${Math.min(100, (view.uncertainty_bits / 3.5) * 100)}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{a.inputs_known}/{a.inputs_total} {t("known")}</p>
        </div>
      )}
      <ul className="max-h-80 space-y-1.5 overflow-auto pr-1">
        {entries.length === 0 && <li className="text-xs text-muted-foreground">—</li>}
        {entries.map(([k, v]) => {
          const f = features[k];
          const shown = f?.kind === "binary" ? (v.value ? "yes" : "no") : `${v.value} ${f?.unit || ""}`;
          return (
            <li key={k} className="flex items-center justify-between gap-2">
              <span className="truncate">{f?.label || k}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="font-mono text-xs">{shown}</span>
                <span className={`rounded px-1 text-[10px] ${SRC[v.source] || "bg-muted"}`} title={view.evidence.find((e) => e.id === v.evidence)?.text}>
                  {v.source}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {view.symptoms?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {view.symptoms.map((s) => (
            <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-xs">{s}</span>
          ))}
        </div>
      )}
    </aside>
  );
}
