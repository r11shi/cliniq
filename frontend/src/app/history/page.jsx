"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageSquareHeart, Plus } from "lucide-react";
import { useLang } from "@/lib/strings";

export default function History() {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  useEffect(() => setItems(JSON.parse(localStorage.getItem("cliniq-sessions") || "[]")), []);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("historyTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("stored")}</p>
        </div>
        <Link href="/chat/" className="btn-primary"><Plus className="size-4" /> {t("newCheck")}</Link>
      </div>
      {items.length === 0 && <div className="panel p-10 text-center text-muted-foreground">{t("historyEmpty")}</div>}
      <div className="space-y-2">
        {items.map((s) => (
          <Link key={s.id} href={`/chat/?s=${s.id}`} className="panel flex items-center gap-4 p-4 transition hover:bg-muted/40">
            <div className="grid size-10 place-items-center rounded-xl border border-border bg-muted"><MessageSquareHeart className="size-5 text-emerald-500" /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.title || "Check-up"}</p>
              <p className="text-xs text-muted-foreground">{new Date(s.at).toLocaleString()}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
