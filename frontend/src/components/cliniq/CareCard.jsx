"use client";

import { MapPin, Phone } from "lucide-react";
import { useLang } from "@/lib/strings";

const TONE = {
  emergency: "bg-red-600 text-white",
  urgent: "bg-orange-500 text-white",
  soon: "bg-amber-100 text-amber-950 dark:bg-amber-500/15 dark:text-amber-100",
  recheck: "bg-accent text-accent-foreground",
  routine: "bg-accent text-accent-foreground",
};

export default function CareCard({ care }) {
  const { t } = useLang();
  if (!care) return null;
  const dark = care.level === "emergency" || care.level === "urgent";
  return (
    <div className={`animate-fadeUp space-y-3 rounded-[24px] p-5 ${TONE[care.level]}`}>
      <div>
        <p className={`text-xs font-semibold ${dark ? "opacity-80" : "opacity-70"}`}>{t("nextStep")}</p>
        <p className="font-display text-2xl font-semibold leading-tight">{t(`care_${care.level}`)}</p>
        <p className="mt-0.5 text-sm opacity-80">{t(`careSub_${care.level}`)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {care.level === "emergency" && (
          <a href="tel:108" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-red-700"><Phone className="size-4" /> {t("callAmbulance")}</a>
        )}
        {care.specialists.map((s) => (
          <a
            key={s}
            href={`https://www.google.com/maps/search/${encodeURIComponent((s === "emergency" ? "hospital emergency" : t(`spec_${s}`)) + " near me")}`}
            target="_blank"
            rel="noreferrer"
            className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${dark ? "bg-white/20 hover:bg-white/30" : "bg-card hover:brightness-95"}`}
          >
            <MapPin className="size-4" /> {t(`spec_${s}`)}
          </a>
        ))}
      </div>
    </div>
  );
}
