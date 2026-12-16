"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ClipboardList, Link2, Stethoscope } from "lucide-react";

export default function Doctor() {
  const router = useRouter();
  const [link, setLink] = useState("");
  const open = () => {
    const token = link.includes("t=") ? new URL(link, window.location.origin).searchParams.get("t") : link.trim();
    if (token) router.push(`/brief/?t=${encodeURIComponent(token)}`);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><Stethoscope className="size-6 text-primary" /> Doctor mode</h1>
        <p className="text-muted-foreground">Open a brief a patient shared with you, or run a case yourself with the same engine.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border bg-card p-5">
          <Link2 className="size-5 text-primary" />
          <h2 className="font-medium">Open a shared brief</h2>
          <p className="text-sm text-muted-foreground">Paste the link or code from the patient&apos;s QR.</p>
          <input className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…/brief/?t=…" />
          <button onClick={open} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Open</button>
        </div>
        <div className="space-y-3 rounded-xl border bg-card p-5">
          <ClipboardList className="size-5 text-primary" />
          <h2 className="font-medium">New case</h2>
          <p className="text-sm text-muted-foreground">
            Enter labs and vitals directly, add the history, and get red flags, guideline findings, calibrated estimates, the next most informative questions and a cited SOAP brief.
          </p>
          <Link href="/check/?mode=doctor" className="inline-flex h-10 items-center rounded-lg border px-4 text-sm font-medium hover:bg-accent">Start case</Link>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Estimates come from US survey data (NHANES) and have not been validated in Indian clinical settings. Use them as one input alongside your own assessment.
      </p>
    </div>
  );
}
