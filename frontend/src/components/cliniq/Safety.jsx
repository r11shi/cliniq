"use client";

import { Phone, AlertTriangle } from "lucide-react";
import { useLang } from "@/lib/strings";

export default function Safety({ safety }) {
  const { t } = useLang();
  if (!safety || safety.level === "none") return null;
  const emergency = safety.level === "emergency";
  return (
    <div
      role="alert"
      className={`rounded-[22px] border-2 p-4 shadow-xl ${emergency ? "border-red-600 bg-red-50 text-red-950 dark:bg-[#2a0a0a] dark:text-red-50" : "border-amber-500 bg-amber-50 text-amber-950 dark:bg-[#231a06] dark:text-amber-50"}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
        <div className="space-y-2">
          <p className="text-lg font-semibold">{emergency ? t("emergencyTitle") : t("urgentTitle")}</p>
          <ul className="space-y-1 text-sm">
            {safety.flags.map((f) => (
              <li key={f.code}>
                <span className="font-medium">{f.reason}</span> {f.action_local}
              </li>
            ))}
          </ul>
          {emergency && (
            <div className="flex flex-wrap gap-2 pt-1">
              <a href="tel:112" className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 font-semibold text-white">
                <Phone className="size-4" /> 112
              </a>
              <a href="tel:108" className="inline-flex items-center gap-2 rounded-full border border-red-600 px-5 py-2.5 font-semibold">
                <Phone className="size-4" /> 108 Ambulance
              </a>
            </div>
          )}
          <p className="text-[11px] opacity-70">Rule-based check, independent of the AI models. Detected: {safety.detected.join(", ").replaceAll("_", " ") || "measured values"}.</p>
        </div>
      </div>
    </div>
  );
}
