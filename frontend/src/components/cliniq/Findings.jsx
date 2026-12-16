"use client";

import { useLang } from "@/lib/strings";

const TONE = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  low: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  borderline: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  normal: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

export default function Findings({ findings, guidelines }) {
  const { t } = useLang();
  if (!findings?.length) return null;
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">{t("findings")}</h3>
      <ul className="divide-y rounded-xl border bg-card">
        {findings.map((f, i) => (
          <li key={i} className="flex items-start gap-3 p-3 text-sm">
            <span className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${TONE[f.level]}`}>{f.level}</span>
            <span className="flex-1">{f.text}</span>
            <a
              href={guidelines?.[f.source]?.url}
              target="_blank"
              rel="noreferrer"
              title={guidelines?.[f.source]?.title}
              className="shrink-0 rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {f.source}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
