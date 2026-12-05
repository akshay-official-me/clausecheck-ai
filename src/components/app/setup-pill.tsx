"use client";
import Link from "next/link";
import { useState } from "react";
import { useWorkspace } from "@/components/app/workspace";
import { Button, linkCls } from "@/components/kit/ui";
import { dismissOnboarding } from "@/lib/actions";

const STEPS = [
  { id: "contract", label: "Review a contract of your own (or the sample)", href: "/app/new/" },
  { id: "decide", label: "Decide one flagged clause", href: "/app/queue/" },
  { id: "signoff", label: "Sign off a contract", href: "/app/contracts/" },
];
export function SetupPill() {
  const { s, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (s.onboarding.dismissed) return null;
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 rounded-full border border-foreground/40 bg-card px-4 text-sm hover:bg-muted">Setup {done}/{STEPS.length}</button>
      {open && (
        <div className="absolute left-0 top-12 z-20 w-80 max-w-[calc(100vw-24px)] rounded-lg border border-foreground/40 bg-card p-3 shadow-xl sm:left-auto sm:right-0">
          <ol>{STEPS.map((x) => <li key={x.id} className="flex items-center justify-between gap-2"><Link href={x.href} className={`${linkCls} text-sm`}>{x.label}</Link>{s.onboarding.steps[x.id] && <span className="text-xs text-ok">Done</span>}</li>)}</ol>
          <Button variant="ghost" onClick={() => update((x) => dismissOnboarding(x).s)}>Hide setup guide</Button>
        </div>
      )}
    </div>
  );
}
