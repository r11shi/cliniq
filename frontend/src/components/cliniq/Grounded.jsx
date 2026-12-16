"use client";

import { useState } from "react";

const SECTION = { subjective: "Subjective", objective: "Objective", assessment: "Assessment", plan_considerations: "Plan considerations" };

export default function Grounded({ result, sections = false }) {
  const [open, setOpen] = useState(null);
  if (!result) return null;
  const facts = Object.fromEntries((result.facts || []).map((f) => [f.id, f]));
  const groups = sections
    ? Object.keys(SECTION).map((s) => [s, result.sentences.filter((x) => x.section === s)]).filter(([, v]) => v.length)
    : [[null, result.sentences]];
  return (
    <div className="space-y-4">
      {groups.map(([name, items]) => (
        <div key={name || "all"} className="space-y-2">
          {name && <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{SECTION[name]}</h4>}
          <ul className="space-y-2">
            {items.map((s, i) => (
              <li key={i} className="text-[15px] leading-relaxed">
                {s.text}{" "}
                {s.cites.map((c) => (
                  <button
                    key={c}
                    onClick={() => setOpen(open === c ? null : c)}
                    className={`ml-0.5 rounded-full border px-1.5 align-middle font-mono text-[10px] font-semibold ${open === c ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {c}
                  </button>
                ))}
                {s.cites.includes(open) && (
                  <span className="mt-1 block rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {open}: {facts[open]?.text} <em>· {facts[open]?.source}</em>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="text-[11px] text-muted-foreground">
        Written by {result.model?.provider} ({result.model?.model}) in {result.model?.seconds}s, then verified: {result.sentences.length} sentence(s) kept, {result.dropped.length} removed
        {result.dropped.length ? ` (${[...new Set(result.dropped.map((d) => d.reason))].join(", ")})` : ""}.
      </p>
    </div>
  );
}
