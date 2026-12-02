"use client";
import Link from "next/link";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend, Stat } from "@/components/kit/charts";
import { Empty, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { analytics } from "@/lib/derive";
import { RATING_LABEL, RATING_ORDER } from "@/lib/review";

export default function Analytics() {
  const { s } = useWorkspace();
  const a = analytics(s);
  const head = <PageHeader title="Analytics" sub="Counted from the live contracts in this browser. Archived contracts are left out." />;
  if (!a.clauses) return <>{head}<Empty title="Nothing to chart yet" body="Review a contract and its clauses are counted here." action={<Link href="/app/new/" className={linkCls}>Start a review</Link>} /></>;
  const statuses = [...a.byStatus].map(([label, n]) => ({ label: label[0].toUpperCase() + label.slice(1), n }));
  const decisions = ([["pending", "Waiting"], ["accept", "Accepted"], ["negotiate", "Negotiate"], ["escalate", "Escalated"]] as const).map(([k, label]) => ({ label, n: a.decisions[k] }));
  const one = (rows: { label: string; n: number }[]) => rows.map((r) => ({ label: r.label, parts: [0, 0, r.n] }));
  return (
    <>
      {head}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clauses read" value={a.clauses} sub={`in ${a.contracts} contracts`} />
        <Stat label="With a checked quote" value={a.quoted} sub={`${Math.round((a.quoted / a.clauses) * 100)}% of clauses`} />
        <Stat label="Unverified" value={a.unverified} sub="quote not accepted" />
        <Stat label="Ratings changed" value={a.overridden} sub="by a person" />
      </div>
      <Note className="mt-3">These describe the sample and your own entries. They are not a measure of how accurate the matcher or any model is.</Note>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Fig title="Clauses by rating" note="After any change a person made." table={{ head: ["Rating", "Clauses"], rows: RATING_ORDER.map((r) => [RATING_LABEL[r], a.ratings[r]]) }}>
          <Bars label="Clauses by rating" rows={RATING_ORDER.map((r) => ({ label: RATING_LABEL[r], parts: [a.ratings[r]], fill: r === "medium" ? "repeating-linear-gradient(135deg, var(--risk-medium) 0 4px, transparent 4px 7px)" : `var(--risk-${r})` }))} />
        </Fig>
        <Fig title="Where the risk sits" note="High and medium clauses by playbook topic." table={{ head: ["Topic", "High", "Medium"], rows: a.topics.map((t) => [t.label, t.parts[0], t.parts[1]]) }}>
          {a.topics.length ? <><Legend names={["High", "Medium"]} /><Bars label="Risk by topic" rows={a.topics} /></> : <p className="text-sm text-muted-foreground">No high or medium clauses.</p>}
        </Fig>
        <Fig title="Decisions on flagged clauses" table={{ head: ["Decision", "Clauses"], rows: decisions.map((r) => [r.label, r.n]) }}><Bars label="Decisions" rows={one(decisions)} /></Fig>
        <Fig title="Contracts by status" table={{ head: ["Status", "Contracts"], rows: statuses.map((r) => [r.label, r.n]) }}><Bars label="Contracts by status" rows={one(statuses)} /></Fig>
      </div>
    </>
  );
}
