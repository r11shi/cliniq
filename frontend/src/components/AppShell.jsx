"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { BarChart3, BookOpen, History, LogIn, LogOut, MessageCircleHeart, Moon, Stethoscope, Sun } from "lucide-react";
import { useLang } from "@/lib/strings";
import { useAuth } from "@/lib/useAuth";

const LANGS = [["en", "EN"], ["hi", "हिं"], ["mr", "मरा"]];

export function Logo({ small = false }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className={`grid place-items-center rounded-[14px] bg-primary text-primary-foreground shadow-[0_6px_16px_-6px_rgba(15,122,85,0.6)] ${small ? "size-8" : "size-10"}`}>
        <svg viewBox="0 0 24 24" className={small ? "size-4" : "size-5"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12h4l2-5 4 10 2-5h6" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-[16px] font-extrabold tracking-tight">ClinIQ</span>
        {!small && <span className="block text-[11px] font-semibold text-muted-foreground">with Asha</span>}
      </span>
    </Link>
  );
}

export default function AppShell({ children }) {
  const path = usePathname();
  const { t, lang, setLang } = useLang();
  const { user, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (path === "/") return children;
  const NAV = [
    { href: "/chat/", label: t("navCheckup"), icon: MessageCircleHeart },
    { href: "/history/", label: t("navHistory"), icon: History },
    { href: "/guide/", label: t("navGuide"), icon: BookOpen },
    { href: "/doctor/", label: t("navDoctor"), icon: Stethoscope },
    { href: "/evidence/", label: t("navEvidence"), icon: BarChart3, desktopOnly: true },
  ];
  const active = (h) => path === h || path === h.slice(0, -1) || (h === "/doctor/" && path.startsWith("/brief"));
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="p-6"><Logo /></div>
        <nav className="flex-1 space-y-1 px-4">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] transition ${active(href) ? "bg-accent font-bold text-accent-foreground" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              <Icon className="size-[18px]" strokeWidth={active(href) ? 2.2 : 1.8} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
            {LANGS.map(([code, name]) => (
              <button key={code} onClick={() => setLang(code)} className={`rounded-full py-1.5 text-[12px] font-bold transition ${lang === code ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {name}
              </button>
            ))}
          </div>
          {mounted && (
            <div className="rounded-[20px] border border-sidebar-border p-3">
              {user ? (
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{user.name?.[0]?.toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold">{user.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                  </div>
                  <button onClick={signOut} title={t("signOut")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><LogOut className="size-4" /></button>
                </div>
              ) : (
                <Link href="/login/" className="flex items-center justify-center gap-2 rounded-full bg-foreground py-2 text-[13px] font-bold text-background"><LogIn className="size-4" /> {t("signIn")}</Link>
              )}
            </div>
          )}
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] leading-snug text-muted-foreground">Emergency: 112 / 108</p>
            {mounted && (
              <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} title={resolvedTheme === "dark" ? t("lightMode") : t("darkMode")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-background/85 px-4 py-2.5 backdrop-blur lg:hidden">
          <Logo small />
          <div className="ml-auto flex items-center gap-1">
            <div className="flex rounded-full bg-muted p-0.5">
              {LANGS.map(([code, name]) => (
                <button key={code} onClick={() => setLang(code)} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${lang === code ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{name}</button>
              ))}
            </div>
            {mounted && (user
              ? <button onClick={signOut} title={t("signOut")} className="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{user.name?.[0]?.toUpperCase()}</button>
              : <Link href="/login/" title={t("signIn")} className="grid size-8 place-items-center rounded-full bg-muted"><LogIn className="size-4" /></Link>)}
          </div>
        </header>
        <main className="mx-auto w-full min-w-0 max-w-[1240px] flex-1 overflow-x-clip p-4 pb-28 md:p-8 lg:pb-8">{children}</main>
        <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-4 rounded-full border border-border bg-card/95 p-1 shadow-[0_10px_30px_-10px_rgba(13,31,25,0.3)] backdrop-blur lg:hidden">
          {NAV.filter((n) => !n.desktopOnly).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold ${active(href) ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}>
              <Icon className="size-5" /> <span className="max-w-full truncate px-1">{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
