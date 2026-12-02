"use client";
import Link from "next/link";
import { useState } from "react";
import { basis } from "@/components/app/clause-card";
import { RiskBadge, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Empty, Field, fieldCls, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { contractHref, escalateMany } from "@/lib/actions";
import { allowed } from "@/lib/db";
import { queue } from "@/lib/derive";

export default function Queue() {
  const { s } = useWorkspace();
  const act = useAct();
  const [rating, setRating] = useState("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const all = queue(s);
  const key = (r: (typeof all)[number]) => `${r.c.id}/${r.clause.id}`;
  const list = all.filter((r) => (!rating || r.rating === rating) && (!q.trim() || `${r.clause.title} ${r.c.title} ${r.f.quote}`.toLowerCase().includes(q.trim().toLowerCase())));
  const chosen = list.filter((r) => picked.includes(key(r)));
  const decide = allowed(s, "decide");
  return (
    <>
      <PageHeader title="Decision queue" sub="Every undecided flagged clause in a live contract, high risk first." />
      <RoleNote need="decide" />
      <Note className="mb-3">Several can be escalated to counsel at once. Accepting or negotiating is done one clause at a time, with the text in front of you.</Note>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Clause, contract or quoted words" className={fieldCls} /></Field>
        <Field label="Rating"><select value={rating} onChange={(e) => setRating(e.target.value)} className={fieldCls}><option value="">All ratings</option><option value="high">High risk</option><option value="medium">Medium risk</option><option value="low">Low risk (unverified)</option><option value="info">No playbook rule (unverified)</option></select></Field>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{list.length} of {all.length} clauses{chosen.length ? ` · ${chosen.length} selected` : ""}</p>
      {decide && list.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={chosen.length === list.length} onChange={(e) => setPicked(e.target.checked ? list.map(key) : [])} />Select all shown</label>
          {chosen.length > 0 && <Button onClick={() => { if (act((x) => escalateMany(x, chosen.map((r) => ({ c: r.c.id, k: r.clause.id }))), "Escalated to counsel", true)) setPicked([]); }}>Escalate {chosen.length} to counsel</Button>}
        </div>
      )}
      {list.length === 0 ? <div className="mt-3"><Empty title={all.length ? "No clauses match" : "Nothing to decide"} body={all.length ? "Try other words or ratings." : "Every flagged clause in a live contract has a decision."} action={all.length ? <Button variant="outline" onClick={() => { setQ(""); setRating(""); }}>Clear filters</Button> : <Link href="/app/contracts/" className={linkCls}>All contracts</Link>} /></div> : (
        <ul className="mt-2 space-y-2">{list.map((r) => (
          <li key={key(r)}><Card className="flex gap-2" bar={`var(--risk-${r.rating})`}>
            {decide && <label className="flex h-11 w-11 shrink-0 items-center justify-center"><input type="checkbox" className="h-5 w-5" checked={picked.includes(key(r))} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, key(r)] : p.filter((x) => x !== key(r))))} /><span className="sr-only">Select clause {r.clause.no} {r.clause.title} of {r.c.title}</span></label>}
            <div className="min-w-0 flex-1" data-r={r.rating}>
              <div className="flex flex-wrap items-center gap-2"><RiskBadge r={r.rating} /><span className="break-words text-xs text-muted-foreground">{r.c.title}</span></div>
              <Link href={`${contractHref(r.c.id)}#${r.clause.id}`} className="flex min-h-11 items-center break-words font-semibold underline-offset-4 hover:underline">{r.clause.no}. {r.clause.title}</Link>
              {r.f.quote && <p className="clause-text break-words text-[15px]"><mark className="q">{r.f.quote}</mark></p>}
              <p className="mt-1 text-xs text-muted-foreground">{basis(r.f)}</p>
            </div>
          </Card></li>))}</ul>
      )}
    </>
  );
}
