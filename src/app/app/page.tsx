"use client";
import Link from "next/link";
import { RiskBadge, SampleChip, StatusChip } from "@/components/app/parts";
import { RiskMap } from "@/components/app/risk-map";
import { SetupPill } from "@/components/app/setup-pill";
import { useWorkspace } from "@/components/app/workspace";
import { Empty, linkCls } from "@/components/kit/ui";
import { contractHref } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { liveContracts, queue, statusOf } from "@/lib/derive";

/** The desk: the clauses that need a person, most serious first, with the words that raised them. */
export default function Desk() {
  const { s } = useWorkspace();
  const list = liveContracts(s);
  const open = queue(s);
  const high = open.filter((r) => r.rating === "high").length;
  const mixed = list.some((c) => !c.isSample);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><h1 className="text-3xl">Open clauses</h1><p className="text-sm text-muted-foreground">{open.length ? `${open.length} waiting for a decision, ${high} high risk. Most serious first.` : "Nothing is waiting for a decision."}</p></div>
        <SetupPill />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Most serious open clauses" className="min-w-0">
          {open.length === 0 ? <Empty title="Nothing to decide" body="Every flagged clause in a live contract has a decision." /> : (
            <ol className="border-t-2 border-foreground/80">{open.slice(0, 6).map((r, i) => (
              <li key={`${r.c.id}-${r.clause.id}`} data-r={r.rating} className="clause rise border-b border-b-border py-3 pl-4" style={{ animationDelay: `${i * 45}ms` }}>
                <div className="flex flex-wrap items-center gap-2"><RiskBadge r={r.rating} /><span className="min-w-0 break-words text-xs text-muted-foreground">{r.c.title}</span></div>
                <h2 className="text-xl"><Link href={`${contractHref(r.c.id)}#${r.clause.id}`} className="flex min-h-11 items-center break-words hover:underline">{r.clause.no}. {r.clause.title}</Link></h2>
                {r.f.quote ? <p className="clause-text break-words"><mark className="q">{r.f.quote}</mark></p> : <p className="text-sm">{r.f.why}</p>}
              </li>))}</ol>
          )}
          {open.length > 6 && <Link href="/app/queue/" className={`${linkCls} mt-2 text-sm`}>See all {open.length} in the queue</Link>}
        </section>
        <section aria-labelledby="docket-h" className="min-w-0">
          <h2 id="docket-h" className="eyebrow mb-1">Contracts on the desk</h2>
          {list.length > 0 && <p className="mb-2 text-xs text-muted-foreground">{mixed ? "" : "All sample contracts. "}Striped columns still need a decision.</p>}
          {list.length === 0 ? <Empty title="No contracts yet" body="Paste a contract and each clause is checked against the playbook, with the words quoted." action={<Link href="/app/new/" className={linkCls}>Start a review</Link>} /> : (
            <ul className="divide-y divide-border border-y border-border">{list.slice(0, 6).map((c) => <li key={c.id} className="py-2.5"><Link href={contractHref(c.id)} className="flex min-h-11 items-center break-words text-sm font-semibold leading-snug hover:underline">{c.title}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={statusOf(s, c)} />{formatDate(c.date)}{c.isSample && mixed && <SampleChip />}</p><RiskMap c={c} small /></li>)}</ul>
          )}
          <Link href="/app/contracts/" className={`${linkCls} mt-1 text-sm`}>All contracts</Link>
        </section>
      </div>
    </>
  );
}
