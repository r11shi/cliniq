"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { MessageSquareHeart, Stethoscope, BarChart3, History, Moon, Sun, Activity } from "lucide-react";
import { useLang } from "@/lib/strings";

const LANGS = [["en", "English"], ["hi", "हिन्दी"], ["mr", "मराठी"]];

export default function AppShell({ children }) {
  const path = usePathname();
  const { t, lang, setLang } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (path === "/") return children;
  const NAV = [
    { href: "/chat/", label: t("navCheckup"), icon: MessageSquareHeart },
    { href: "/history/", label: t("navHistory"), icon: History },
    { href: "/doctor/", label: t("navDoctor"), icon: Stethoscope },
    { href: "/evidence/", label: t("navEvidence"), icon: BarChart3 },
  ];
  const active = (h) => path === h || path === h.slice(0, -1) || (h === "/doctor/" && path.startsWith("/brief"));
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Link href="/" className="flex items-center gap-3 p-6">
          <div className="grid size-10 place-items-center rounded-[12px] bg-foreground shadow-sm">
            <Activity className="size-5 text-background" strokeWidth={2.2} />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-bold leading-tight tracking-tight">ClinIQ</span>
            <span className="mt-1 text-[10px] font-extrabold uppercase leading-tight tracking-widest text-muted-foreground">Visit prep</span>
          </div>
        </Link>
        <div className="flex-1 px-4 pt-2">
          <p className="label-caps mb-3 px-3">{t("navMenu")}</p>
          <nav className="space-y-0.5">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[14px] transition ${active(href) ? "border-border bg-muted font-semibold" : "border-transparent font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
              >
                <Icon className="size-[18px]" strokeWidth={active(href) ? 2 : 1.6} />
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="space-y-3 p-4">
          <div className="rounded-[18px] border border-sidebar-border p-1.5">
            <div className="grid grid-cols-3 gap-1">
              {LANGS.map(([code, name]) => (
                <button key={code} onClick={() => setLang(code)} className={`rounded-lg py-1.5 text-[12px] font-semibold ${lang === code ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
                  {name}
                </button>
              ))}
            </div>
          </div>
          {mounted && <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-muted-foreground hover:bg-muted/50 hover:text-foreground">
            {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />} {resolvedTheme === "dark" ? t("lightMode") : t("darkMode")}
          </button>}
          <p className="px-3 text-[11px] leading-snug text-muted-foreground">{t("disclaimerShort")}</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/85 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2 font-bold"><Activity className="size-5" /> ClinIQ</Link>
          <div className="ml-auto flex gap-1">
            {LANGS.map(([code]) => (
              <button key={code} onClick={() => setLang(code)} className={`rounded-md px-2 py-1 text-[11px] font-semibold ${lang === code ? "bg-foreground text-background" : "text-muted-foreground"}`}>{code.toUpperCase()}</button>
            ))}
          </div>
        </header>
        <main className="mx-auto w-full min-w-0 max-w-[1240px] flex-1 overflow-x-clip p-4 pb-24 md:p-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-background/95 backdrop-blur lg:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${active(href) ? "text-foreground" : "text-muted-foreground"}`}>
              <Icon className="size-5" /> {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
