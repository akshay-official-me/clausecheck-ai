"use client";
import Link from "next/link";
import { RiskBadge, SampleChip, StatusChip } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Stat } from "@/components/kit/charts";
import { IconCheck } from "@/components/kit/icons";
import { Button, Card, Empty, linkCls, PageHeader } from "@/components/kit/ui";
import { contractHref, dismissOnboarding } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed, me } from "@/lib/db";
import { liveContracts, queue, statusOf } from "@/lib/derive";

const STEPS = [
  { id: "contract", label: "Review a contract of your own (or the sample)", href: "/app/new/" },
  { id: "decide", label: "Decide one flagged clause", href: "/app/queue/" },
  { id: "signoff", label: "Sign off a contract", href: "/app/contracts/" },
];
export default function Overview() {
  const { s, update } = useWorkspace();
  const list = liveContracts(s);
  const open = queue(s);
  const by = (x: string) => list.filter((c) => statusOf(s, c) === x).length;
  return (
    <>
      <PageHeader title={`Hello, ${me(s)!.name.split(" ")[0]}`} sub="What is waiting for a decision, a re-run or a signature."
        actions={allowed(s, "edit") ? <Link href="/app/new/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">New review</Link> : undefined} />
      {!s.onboarding.dismissed && (
        <Card className="mb-5" bar="var(--primary)">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">First run: three steps</h2><Button variant="ghost" onClick={() => update((x) => dismissOnboarding(x).s)}>Dismiss setup</Button></div>
          <ol className="mt-1">{STEPS.map((x, i) => (
            <li key={x.id} className="flex items-center gap-3">
              <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-foreground/40 font-mono text-[11px]">{s.onboarding.steps[x.id] ? <IconCheck width={14} height={14} /> : i + 1}</span>
              <Link href={x.href} className={`${linkCls} text-sm`}>{x.label}</Link>{s.onboarding.steps[x.id] && <span className="text-xs text-ok">Done</span>}
            </li>))}</ol>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clauses to decide" value={open.length} sub={`${open.filter((r) => r.rating === "high").length} high risk`} href="/app/queue/" />
        <Stat label="Needs re-run" value={by("needs re-run")} sub="text or playbook changed" href="/app/contracts/?status=needs%20re-run" />
        <Stat label="Ready to sign" value={by("ready to sign")} sub="all decided" href="/app/contracts/?status=ready%20to%20sign" />
        <Stat label="Signed off" value={by("signed off")} sub={`of ${list.length} live contracts`} href="/app/contracts/?status=signed%20off" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="open-h" className="min-w-0">
          <h2 id="open-h" className="mb-2 text-xl">Most serious open clauses</h2>
          {open.length === 0 ? <Empty title="Nothing to decide" body="Every flagged clause in a live contract has a decision." /> : (
            <ul className="space-y-2">{open.slice(0, 5).map((r) => <li key={`${r.c.id}-${r.clause.id}`}><Card bar={`var(--risk-${r.rating})`}><RiskBadge r={r.rating} /><Link href={`${contractHref(r.c.id)}#${r.clause.id}`} className="flex min-h-11 items-center break-words font-semibold hover:underline">{r.clause.no}. {r.clause.title}</Link><p className="break-words text-xs text-muted-foreground">{r.c.title}</p></Card></li>)}</ul>
          )}
          {open.length > 5 && <Link href="/app/queue/" className={`${linkCls} mt-1 text-sm`}>See all {open.length}</Link>}
        </section>
        <section aria-labelledby="recent-h" className="min-w-0">
          <h2 id="recent-h" className="mb-2 text-xl">Recent contracts</h2>
          {list.length === 0 ? <Empty title="No contracts yet" body="Paste a contract and each clause is checked against the playbook, with the words quoted." action={<Link href="/app/new/" className={linkCls}>Start a review</Link>} /> : (
            <ul className="space-y-2">{list.slice(0, 5).map((c) => <li key={c.id}><Card><Link href={contractHref(c.id)} className="flex min-h-11 items-center break-words font-semibold hover:underline">{c.title}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={statusOf(s, c)} />{formatDate(c.date)}{c.isSample && <SampleChip />}</p></Card></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
