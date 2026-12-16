"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, MessageSquareHeart, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/useAuth";
import { useLang } from "@/lib/strings";

export default function History() {
  const { t } = useLang();
  const { user, ready } = useAuth();
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!ready) return;
    const local = JSON.parse(localStorage.getItem("cliniq-sessions") || "[]");
    if (!user) return setItems(local);
    const titles = Object.fromEntries(local.map((s) => [s.id, s.title]));
    api("/me/sessions")
      .then((list) => setItems(list.map((s) => ({ id: s.id, title: s.title || titles[s.id], at: s.created, safety: s.safety }))))
      .catch(() => setItems(local));
  }, [user, ready]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("historyTitle")}</h1>
          <p className="text-sm text-muted-foreground">{user ? `${t("signedInAs")} ${user.email}` : t("stored")}</p>
        </div>
        <div className="flex gap-2">
          {ready && !user && <Link href="/login/?next=/history/" className="btn-ghost">{t("signIn")}</Link>}
          <Link href="/chat/?new=1" className="btn-primary"><Plus className="size-4" /> {t("newCheck")}</Link>
        </div>
      </div>
      {items.length === 0 && <div className="panel p-10 text-center text-muted-foreground">{t("historyEmpty")}</div>}
      <div className="space-y-2">
        {items.map((s) => (
          <Link key={s.id} href={`/chat/?s=${s.id}`} className="panel flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
            <div className="grid size-11 place-items-center rounded-2xl bg-accent">
              {s.safety && s.safety !== "none" ? <AlertTriangle className="size-5 text-red-500" /> : <MessageSquareHeart className="size-5 text-primary" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.title || "Check-up"}</p>
              <p className="text-xs text-muted-foreground">{new Date(s.at).toLocaleString()}</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    </div>
  );
}
