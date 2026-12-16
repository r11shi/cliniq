"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, Lock } from "lucide-react";
import { api, auth } from "@/lib/api";
import { useLang } from "@/lib/strings";
import Sakhi from "@/components/cliniq/Sakhi";

function LoginInner() {
  const { t } = useLang();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState(params.get("mode") === "signup" ? "signup" : "signin");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = params.get("next") || "/chat/";

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = mode === "signup" ? form : { email: form.email, password: form.password };
      const r = await api(mode === "signup" ? "/auth/register" : "/auth/login", { method: "POST", body });
      auth.save(r);
      // Move this device's guest check-ups into the account.
      const local = JSON.parse(localStorage.getItem("cliniq-sessions") || "[]");
      await Promise.all(local.map((s) => api(`/sessions/${s.id}/claim`, { method: "POST" }).catch(() => {})));
      router.replace(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-[75vh] max-w-md place-items-center">
      <div className="panel w-full space-y-6 p-7 animate-fadeUp">
        <div className="flex flex-col items-center gap-3 text-center">
          <Sakhi size={64} />
          <h1 className="text-2xl font-bold tracking-tight">{mode === "signup" ? t("signUp") : t("signIn")}</h1>
          <p className="text-sm text-muted-foreground">{t("authWhy")}</p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && <input className="field" placeholder={t("name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoComplete="name" />}
          <input className="field" type="email" placeholder={t("email")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" />
          <input className="field" type="password" placeholder={t("password")} minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          {error && <p className="rounded-2xl bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} {mode === "signup" ? t("signUp") : t("signIn")}</button>
        </form>
        <div className="space-y-2 text-center text-sm">
          <button className="font-semibold text-primary" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? t("haveAccount") : t("noAccount")}</button>
          <p><Link href="/chat/" className="text-muted-foreground hover:text-foreground">{t("guest")} →</Link></p>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return <Suspense><LoginInner /></Suspense>;
}
