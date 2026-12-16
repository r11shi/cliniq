"use client";

import { pct } from "@/lib/api";
import { useLang } from "@/lib/strings";

const STATUS = {
  flagged: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  not_flagged: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  uncertain: "bg-muted text-muted-foreground",
};

export default function RiskTable({ assessment, compact = false }) {
  const { t } = useLang();
  if (!assessment?.ready) return null;
  const label = { flagged: t("flagged"), not_flagged: t("notFlagged"), uncertain: t("uncertain") };
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-semibold">{t("estimates")}</h3>
        {!compact && <p className="text-xs text-muted-foreground">{t("estimatesNote")}</p>}
      </div>
      {assessment.out_of_training_range?.length > 0 && (
        <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200">
          Some values are outside the range seen in training ({assessment.out_of_training_range.map((o) => o.label).join(", ")}), so every estimate is shown as uncertain.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {assessment.conditions.map((c) => (
          <div key={c.condition} className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{c.label}</span>
              <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS[c.status]}`}>{label[c.status]}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums">{pct(c.probability)}</span>
              <span className="text-xs text-muted-foreground">
                {t("average")} {pct(c.baseline)}
              </span>
            </div>
            <div className="relative mt-2 h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(1, c.probability * 100)}%` }} />
              <div className="absolute top-[-3px] h-[14px] w-0.5 bg-foreground/60" style={{ left: `${c.baseline * 100}%` }} title="survey average" />
            </div>
            {!compact && c.drivers.length > 0 && (
              <div className="mt-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{t("drivers")}</p>
                {c.drivers.map((d) => (
                  <div key={d.feature} className="flex justify-between text-xs">
                    <span>
                      {d.label} <span className="text-muted-foreground">({typeof d.value === "number" && d.value <= 1 && d.value >= 0 && !["eosinophils_pct"].includes(d.feature) && Number.isInteger(d.value) ? (d.value ? "yes" : "no") : d.value})</span>
                    </span>
                    <span className={`font-mono ${d.effect > 0 ? "text-orange-600 dark:text-orange-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                      {d.effect > 0 ? "+" : "−"}{Math.abs(d.effect * 100).toFixed(1)} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {!compact && (
        <p className="text-[11px] text-muted-foreground">
          Status uses class-conditional conformal prediction (α = 0.1): “uncertain” means the data are consistent with both outcomes. Drivers are associations in survey data, not causes; for example, treated patients may have lower measured values.
        </p>
      )}
    </section>
  );
}
