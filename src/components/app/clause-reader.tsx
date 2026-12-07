"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { clausesOf, openClauses, ratingCounts, reviewOf } from "@/lib/derive";
import { effective, needsDisposition, RATING_LABEL, RATING_ORDER } from "@/lib/review";
import type { Clause, Contract } from "@/lib/types";
import { ClauseCard } from "./clause-card";
import { RiskMap } from "./risk-map";

const FILTERS = [["all", "All"], ["open", "Needs decision"], ["high", "High"], ["medium", "Medium"]] as const;
type Filter = (typeof FILTERS)[number][0];
const DONE = { pending: "Needs decision", accept: "Accepted", negotiate: "Negotiate", escalate: "Escalated" } as const;
const watch = (f: () => void) => { window.addEventListener("hashchange", f); window.addEventListener("popstate", f); return () => { window.removeEventListener("hashchange", f); window.removeEventListener("popstate", f); }; };

/** The contract read one clause at a time: an index with risk colours beside the open clause (a bottom sheet on small screens). */
export function ClauseReader({ c, last, onSelect }: { c: Contract; last: string; onSelect: (id: string) => void }) {
  const hash = useSyncExternalStore(watch, () => window.location.hash.slice(1), () => "");
  const clauses = clausesOf(c);
  const open = openClauses(c);
  const rate = (x: Clause) => effective(c.findings[x.id], c.reviews[x.id]);
  // Pinned on first view, so deciding a clause never swaps the page under the reader.
  const [first] = useState(() => (open.find((x) => rate(x) === "high") ?? open[0] ?? clauses[0])?.id ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [sheet, setSheet] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const current = [hash, last, first].map((id) => clauses.find((x) => x.id === id)).find(Boolean) ?? clauses[0];
  const match = (f: Filter) => clauses.filter((x) => f === "all" || (f === "open" ? open.some((o) => o.id === x.id) : rate(x) === f));
  const shown = match(filter);
  const select = (id: string, scroll = true) => {
    window.history.replaceState(null, "", `#${id}`);
    window.dispatchEvent(new Event("hashchange"));
    onSelect(id);
    setSheet(false);
    if (scroll) requestAnimationFrame(() => { const el = pane.current; if (el && (el.getBoundingClientRect().top < 0 || el.getBoundingClientRect().top > window.innerHeight / 2)) el.scrollIntoView(); });
  };
  // A link that names a clause brings it into view.
  useEffect(() => { if (window.location.hash) pane.current?.scrollIntoView(); }, []);
  if (!current) return <p className="text-sm text-muted-foreground">No clauses in this contract.</p>;

  const pick = (f: Filter) => { setFilter(f); const list = match(f); if (list.length && !list.some((x) => x.id === current.id)) select(list[0].id, false); };
  const at = clauses.indexOf(current);
  const nextOpen = open.find((x) => clauses.indexOf(x) > at) ?? open.find((x) => x.id !== current.id);
  const prev = [...shown].reverse().find((x) => clauses.indexOf(x) < at);
  const next = shown.find((x) => clauses.indexOf(x) > at);
  const quiet = filter === "all" ? shown.filter((x) => ["low", "info"].includes(rate(x)) && !open.includes(x) && !c.findings[x.id]?.unverified) : [];
  const counts = ratingCounts(c);
  const state = (x: Clause) => { const f = c.findings[x.id], r = reviewOf(c, x.id); return f && needsDisposition(f, r) ? DONE[r.disposition] : ""; };
  const item = (x: Clause) => (
    <li key={x.id}>
      <button type="button" className="idx" data-r={rate(x)} aria-current={x.id === current.id ? "true" : undefined} onClick={() => select(x.id)}>
        <span className="min-w-0 flex-1 break-words">{x.no}. {x.title}<span className="sr-only">, {RATING_LABEL[rate(x)]}</span></span>
        {c.findings[x.id]?.unverified && <span className="shrink-0 font-mono text-[11px] text-signal">Unverified</span>}
        {state(x) && <span className={cn("shrink-0 font-mono text-[11px]", state(x) === DONE.pending ? "text-amber" : "text-ok")}>{state(x) === DONE.pending ? "Open" : state(x)}</span>}
      </button>
    </li>
  );
  const index = (
    <>
      <div role="group" aria-label="Filter clauses" className="flex flex-wrap gap-1">{FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => pick(k)} className={cn("min-h-11 min-w-11 whitespace-nowrap rounded-lg border px-2 text-[12.5px]", filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>{label}</button>)}</div>
      {shown.length === 0 && <p role="status" className="mt-3 text-sm text-muted-foreground">{filter === "open" ? "No clauses need a decision. Go to Sign-off." : "No clauses have this rating."}</p>}
      <ol aria-label="Clause index" className="mt-2 divide-y divide-border">{shown.filter((x) => !quiet.includes(x)).map(item)}</ol>
      {quiet.length > 0 && (
        <details className="mt-1 border-t border-border" open={quiet.some((x) => x.id === current.id) || undefined}>
          <summary className="min-h-11 cursor-pointer py-3 text-[13px] text-muted-foreground">Low risk or no rule ({quiet.length})</summary>
          <ol className="divide-y divide-border">{quiet.map(item)}</ol>
        </details>
      )}
      <ul aria-label="Ratings" className="mt-3 flex flex-wrap gap-1.5">{RATING_ORDER.map((r) => <li key={r} className={`badge badge-${r}`}>{counts[r]} {RATING_LABEL[r].toLowerCase()}</li>)}</ul>
      <p className="mt-2 text-xs text-muted-foreground">{c.engine.label} · {formatTime(c.ranAt)}</p>
    </>
  );
  const step = (x: Clause | undefined, label: string) => <Button variant="outline" disabled={!x} onClick={() => x && select(x.id)}>{label}</Button>;
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside aria-label="Contract clauses" className="sticky top-16 hidden max-h-[calc(100dvh-4.5rem)] self-start overflow-y-auto p-0.5 lg:block">{index}</aside>
      <div ref={pane} className="min-w-0 scroll-mt-20">
        <RiskMap c={c} current={current.id} onPick={(id) => select(id, false)} />
        <div key={current.id} className="turn"><ClauseCard c={c} clause={current} /></div>
        <div className="mt-3 hidden flex-wrap items-center gap-2 lg:flex">
          {step(prev, "Previous clause")}{step(next, "Next clause")}
          <span className="flex-1" />
          {nextOpen ? <Button onClick={() => select(nextOpen.id)}>Next undecided</Button> : <p className="text-sm text-muted-foreground">Nothing else needs a decision.</p>}
        </div>
      </div>
      <div className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t-2 border-foreground/80 bg-card p-2 lg:hidden">
        <Button variant="outline" disabled={!prev} aria-label="Previous clause" onClick={() => prev && select(prev.id)}>‹</Button>
        <Button variant="outline" className="min-w-0 flex-1 whitespace-nowrap px-1" aria-haspopup="dialog" onClick={() => setSheet(true)}>{at + 1} of {clauses.length} · Index</Button>
        <Button variant="outline" disabled={!next} aria-label="Next clause" onClick={() => next && select(next.id)}>›</Button>
        {nextOpen && <Button onClick={() => select(nextOpen.id)} aria-label="Next undecided">Next open</Button>}
      </div>
      <Sheet open={sheet} onClose={() => setSheet(false)}>{index}</Sheet>
    </div>
  );
}

function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="sheet lg:hidden" aria-label="Clause index" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="p-3"><div className="mb-2 flex items-center justify-between"><h2 className="text-xl">Clause index</h2><Button variant="ghost" onClick={onClose}>Close</Button></div>{children}</div>}
    </dialog>
  );
}
