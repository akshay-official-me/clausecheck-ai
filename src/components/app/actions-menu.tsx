"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function ActionsMenu({ items }: { items: { label: string; run: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div className="relative shrink-0" ref={ref}>
      <button ref={button} type="button" aria-label="Contract actions" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card text-lg font-bold hover:bg-muted"><span aria-hidden>⋯</span></button>
      {open && (
        <ul className="absolute right-0 top-12 z-30 w-52 rounded-lg border border-foreground/40 bg-card p-1.5 shadow-xl">
          {items.map((x) => <li key={x.label}><button type="button" onClick={() => { setOpen(false); x.run(); }} className={cn("flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm hover:bg-muted", x.danger && "text-signal")}>{x.label}</button></li>)}
        </ul>
      )}
    </div>
  );
}
