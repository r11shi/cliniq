"use client";

import { useLang } from "@/lib/strings";

const DOT = { critical: "bg-red-600", high: "bg-orange-500", low: "bg-orange-500", borderline: "bg-amber-400", normal: "bg-primary" };

export default function Findings({ findings, guidelines }) {
  const { t } = useLang();
  if (!findings?.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-lg font-semibold">{t("findings")}</h3>
      <ul className="space-y-2">
        {findings.map((f, i) => (
          <li key={i} className="flex items-start gap-3 text-[15px] leading-snug">
            <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[f.level]}`} />
            <a href={guidelines?.[f.source]?.url} target="_blank" rel="noreferrer" title={`${f.source}: ${guidelines?.[f.source]?.title || ""}`} className="hover:underline">
              {f.text}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
