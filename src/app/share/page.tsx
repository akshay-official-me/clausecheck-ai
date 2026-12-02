"use client";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { RiskBadge } from "@/components/app/parts";
import { SiteShell } from "@/components/kit/site-shell";
import { Button, Card, Empty, linkCls, Note, Skeleton } from "@/components/kit/ui";
import { formatDate, formatTime } from "@/lib/dates";
import { NOT_LEGAL_ADVICE } from "@/lib/exporter";
import { decodeShare } from "@/lib/share";

const subscribe = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
const DECISION = { pending: "No decision needed", accept: "Accepted as is", negotiate: "Negotiate with fallback", escalate: "Escalate to counsel" };
export default function SharePage() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  const x = useMemo(() => (hash ? decodeShare(hash.replace(/^#d=/, "")) : null), [hash]);
  return (
    <SiteShell name="ClauseCheck AI" tagline="Shared read-only summary" repo="https://github.com/akshay-official-me/clausecheck-ai">
      <div className="mx-auto max-w-3xl">
        {hash === null ? <Skeleton className="h-64" /> : !x ? <><h1 className="mb-4 text-3xl">Shared summary</h1><Empty title="This link cannot be read" body="It may be incomplete or changed. Ask the sender for a new one." action={<Link href="/" className={linkCls}>About ClauseCheck</Link>} /></> : (
          <>
            <p className="eyebrow">Read-only snapshot{x.sample ? " · fictional sample data" : ""}</p>
            <h1 className="mt-2 break-words text-3xl">{x.title}</h1>
            <p className="mt-1 break-words text-muted-foreground">{x.counterparty || "Other party not stated"} · received {formatDate(x.date)}</p>
            <p className="mt-1 break-words text-sm">The link says it was signed off by <b>{x.by}</b> on {formatTime(x.at)}. {x.method}.</p>
            <Note tone="amber" className="mt-3">Anyone can make or edit a link like this, and it does not change if the sign-off is later withdrawn. Check with the sender. {NOT_LEGAL_ADVICE}</Note>
            <Button variant="outline" className="no-print mt-3" onClick={() => window.print()}>Print or PDF</Button>
            <h2 className="mb-2 mt-6 text-2xl">Clauses</h2>
            <ul className="space-y-2">{x.rows.map(([no, title, rating, decision], i) => <li key={i}><Card bar={`var(--risk-${rating})`}><p className="break-words font-semibold">{no}. {title}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-sm"><RiskBadge r={rating} />{DECISION[decision]}</p></Card></li>)}</ul>
          </>
        )}
      </div>
    </SiteShell>
  );
}
