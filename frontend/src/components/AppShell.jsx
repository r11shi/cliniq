"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { BookOpen, FolderHeart, LogIn, LogOut, MessageCircle, Moon, Stethoscope, Sun } from "lucide-react";
import { useLang } from "@/lib/strings";
import { useAuth } from "@/lib/useAuth";
import BrandMark from "@/components/cliniq/BrandMark";

const LANGS = [["en", "EN"], ["hi", "हिं"], ["mr", "मरा"]];

export function Logo({ size = 34 }) {
  return (
    <Link href="/" className="flex items-center gap-2">
      <BrandMark size={size} />
      <span className="font-display text-[22px] font-semibold leading-none">ClinIQ</span>
    </Link>
  );
}

function LangSwitch({ small }) {
  const { lang, setLang } = useLang();
  return (
    <div className="flex rounded-full bg-muted p-0.5">
      {LANGS.map(([code, name]) => (
        <button key={code} onClick={() => setLang(code)} className={`rounded-full font-semibold transition ${small ? "px-2.5 py-1 text-[11px]" : "flex-1 py-1.5 text-xs"} ${lang === code ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{name}</button>
      ))}
    </div>
  );
}

export default function AppShell({ children }) {
  const path = usePathname();
  const { t } = useLang();
  const { user, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (path === "/") return children;
  const chat = path.startsWith("/chat");
  const NAV = [
    { href: "/chat/", label: t("navCheckup"), icon: MessageCircle },
    { href: "/history/", label: t("navHistory"), icon: FolderHeart },
    { href: "/guide/", label: t("navGuide"), icon: BookOpen },
    { href: "/doctor/", label: t("navDoctor"), icon: Stethoscope },
  ];
  const active = (h) => path === h || path === h.slice(0, -1) || (h === "/doctor/" && path.startsWith("/brief"));
  return (
    <div className="flex h-[100dvh] bg-background text-foreground">
      <aside className="hidden w-[232px] shrink-0 flex-col p-4 lg:flex">
        <div className="px-2 py-3"><Logo /></div>
        <nav className="mt-6 flex-1 space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] transition ${active(href) ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <Icon className={`size-[18px] ${active(href) ? "text-primary" : ""}`} /> {label}
            </Link>
          ))}
        </nav>
        <div className="space-y-2">
          <LangSwitch />
          {mounted && (
            <div className="flex items-center gap-2 px-1">
              {user ? (
                <>
                  <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{user.name?.[0]?.toUpperCase()}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{user.name}</span>
                  <button onClick={signOut} title={t("signOut")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"><LogOut className="size-4" /></button>
                </>
              ) : (
                <Link href="/login/" className="flex flex-1 items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold hover:bg-muted"><LogIn className="size-4" /> {t("signIn")}</Link>
              )}
              <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted">
                {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:py-3 lg:pr-3">
        <header className="flex shrink-0 items-center gap-2 px-4 py-2.5 lg:hidden">
          <Logo size={30} />
          <div className="ml-auto flex items-center gap-1.5">
            <LangSwitch small />
            {chat && <Link href="/history/" title={t("navHistory")} className="grid size-9 place-items-center rounded-full bg-muted"><FolderHeart className="size-4" /></Link>}
            {mounted && (user
              ? <button onClick={signOut} title={t("signOut")} className="grid size-9 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{user.name?.[0]?.toUpperCase()}</button>
              : <Link href="/login/" title={t("signIn")} className="grid size-9 place-items-center rounded-full bg-muted"><LogIn className="size-4" /></Link>)}
          </div>
        </header>
        <main className={`min-h-0 flex-1 lg:rounded-[32px] lg:bg-muted/50 ${chat ? "flex flex-col overflow-hidden" : "overflow-y-auto"}`}>
          {chat ? children : <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4 md:px-8 md:pt-10 lg:pb-10">{children}</div>}
        </main>
        {!chat && (
          <nav className="fixed inset-x-4 bottom-4 z-30 grid grid-cols-4 rounded-full bg-card/95 p-1 shadow-[0_10px_30px_-10px_rgba(13,31,25,0.35)] ring-1 ring-border backdrop-blur lg:hidden">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold ${active(href) ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}>
                <Icon className="size-5" /> <span className="max-w-full truncate px-1">{label}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
