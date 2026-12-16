"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { useLang } from "@/lib/strings";

const LOCALE = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

export default function Voice({ onText }) {
  const { lang, t } = useLang();
  const [on, setOn] = useState(false);
  const rec = useRef(null);
  const [Supported, setSupported] = useState(null);
  useEffect(() => setSupported(() => window.SpeechRecognition || window.webkitSpeechRecognition || null), []);
  if (!Supported) return null;
  const toggle = () => {
    if (on) {
      rec.current?.stop();
      return;
    }
    const r = new Supported();
    r.lang = LOCALE[lang];
    r.interimResults = false;
    r.continuous = true;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };
  return (
    <button type="button" onClick={toggle} title={on ? t("listening") : t("speak")} className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-semibold ${on ? "bg-red-500/10 text-red-600" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
      {on ? <MicOff className="size-4" /> : <Mic className="size-5" />} <span className={on ? "" : "hidden sm:inline"}>{on ? t("listening") : t("speak")}</span>
    </button>
  );
}
