"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Moon, Sun, Stethoscope } from "lucide-react";
import { useLang } from "@/lib/strings";

const LANGS = [
  ["en", "EN"],
  ["hi", "हिं"],
  ["mr", "मरा"],
];

export default function Header() {
  const { lang, setLang, t } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Stethoscope className="size-4" />
          </span>
          <span>ClinIQ</span>
        </Link>
        <nav className="ml-4 hidden items-center gap-1 text-sm sm:flex">
          <Link href="/check/" className="rounded-md px-3 py-1.5 hover:bg-accent">{t("start")}</Link>
          <Link href="/doctor/" className="rounded-md px-3 py-1.5 hover:bg-accent">{t("doctorMode")}</Link>
          <Link href="/evidence/" className="rounded-md px-3 py-1.5 hover:bg-accent">{t("evidence")}</Link>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <div className="flex rounded-lg border p-0.5" role="group" aria-label="Language">
            {LANGS.map(([code, label]) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${lang === code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="grid size-8 place-items-center rounded-md hover:bg-accent"
          >
            {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </div>
      <nav className="flex justify-around border-t py-1 text-xs sm:hidden">
        <Link href="/check/" className="px-3 py-1.5">{t("start")}</Link>
        <Link href="/doctor/" className="px-3 py-1.5">{t("doctorMode")}</Link>
        <Link href="/evidence/" className="px-3 py-1.5">{t("evidence")}</Link>
      </nav>
    </header>
  );
}
