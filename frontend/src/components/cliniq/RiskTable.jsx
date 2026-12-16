"use client";

import { pct } from "@/lib/api";
import { useLang } from "@/lib/strings";

const PILL = {
  flagged: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  not_flagged: "bg-accent text-accent-foreground",
  uncertain: "bg-muted text-muted-foreground",
};

// detailed: show the main drivers (used on the clinician summary).
export default function RiskTable({ assessment, detailed = false }) {
  const { t } = useLang();
  if (!assessment?.ready) return null;
  const label = { flagged: t("flagged"), not_flagged: t("notFlagged"), uncertain: t("uncertain") };
  const rows = [...assessment.conditions].sort((a, b) => (a.status === "flagged" ? -1 : 0) - (b.status === "flagged" ? -1 : 0) || b.probability - a.probability);
  return (
    <section className="space-y-2">
      <h3 className="text-lg font-semibold">{t("estimates")}</h3>
      <div className="stagger space-y-3">
        {rows.map((c) => (
          <div key={c.condition}>
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{t(`c_${c.condition}`)}</span>
              <span className="font-display text-lg font-semibold tabular-nums">{pct(c.probability)}</span>
              <span className={`w-24 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ${PILL[c.status]}`}>{label[c.status]}</span>
            </div>
            <div className="relative mt-1.5 h-1.5 rounded-full bg-muted">
              <div className={`animate-grow h-1.5 rounded-full ${c.status === "flagged" ? "bg-orange-500" : "bg-primary"}`} style={{ width: `${Math.max(2, c.probability * 100)}%` }} />
              <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-foreground/40" style={{ left: `${c.baseline * 100}%` }} title={`${t("average")} ${pct(c.baseline)}`} />
            </div>
            {detailed && c.drivers.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">{c.drivers.slice(0, 3).map((d) => `${d.label} ${d.effect > 0 ? "↑" : "↓"}`).join(" · ")}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
