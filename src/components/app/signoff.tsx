"use client";
import { useState } from "react";
import { IconCheck, IconCopy, IconDownload, IconPrint } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm } from "@/components/kit/ui";
import { contractHref, logExport, releasable, signOff, withdrawSignoff } from "@/lib/actions";
import { formatTime } from "@/lib/dates";
import { allowed, me } from "@/lib/db";
import { blockersFor, clausesOf, fingerprint, openClauses } from "@/lib/derive";
import { download, slug } from "@/lib/download";
import { exportOf, NOT_LEGAL_ADVICE, reviewCsv, reviewMemo } from "@/lib/exporter";
import { effective, RATING_LABEL } from "@/lib/review";
import { encodeShare, summaryOf } from "@/lib/share";
import type { Contract } from "@/lib/types";
import { latest } from "@/lib/use-db";
import Link from "next/link";
import { useAct, useWorkspace } from "./workspace";

const DECISION = { pending: "No decision needed", accept: "Accepted as is", negotiate: "Negotiate with fallback", escalate: "Escalate to counsel" };
export function SignoffPanel({ c }: { c: Contract }) {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const print = fingerprint(c);
  // The tick is tied to what was on screen when it was made: any change clears it.
  const [ticked, setTicked] = useState("");
  const confirmed = ticked === print;
  const [withdrawing, setWithdrawing] = useState(false);
  const [link, setLink] = useState("");
  const can = allowed(s, "decide") && !c.archived;
  const blockers = blockersFor(s, c, me(s)?.name ?? "", confirmed);
  const open = openClauses(c);
  const release = (what: string, go: (x: Contract) => void) => {
    const x = releasable(latest(), c.id, print);
    if (!x) return toast("Not exported: the sign-off no longer covers this contract. Check it and sign off again.", { bad: true });
    go(x);
    act((st) => logExport(st, c.id, what));
  };
  const name = slug(c.title);
  if (c.signoff) return (
    <div className="space-y-3">
      <Card bar="var(--risk-low)">
        <p className="stamp flex items-center gap-2 font-display text-2xl text-ok"><IconCheck />Signed off</p>
        <p className="mt-1 text-sm">By <b>{c.signoff.by}</b> on {formatTime(c.signoff.at)}. {c.engine.label}.</p>
        <p className="mt-1 text-xs text-muted-foreground">Any change to the contract, a decision, a note, the wording or the playbook withdraws this. {NOT_LEGAL_ADVICE}</p>
        <div className="no-print mt-3 flex flex-wrap gap-2">
          <Button onClick={() => release("Review CSV exported", (x) => download(`${name}.csv`, reviewCsv(exportOf(x)), "text/csv"))}><IconDownload />Review CSV</Button>
          <Button variant="outline" onClick={() => release("Memo exported", (x) => download(`${name}.md`, reviewMemo(x), "text/markdown"))}><IconDownload />Memo (Markdown)</Button>
          <Button variant="outline" onClick={() => release("Print opened", () => window.print())}><IconPrint />Print or PDF</Button>
          <Button variant="outline" onClick={() => release("Share link made", async (x) => {
            const data = encodeShare(summaryOf(x));
            if (!data) return toast("This contract is too large for a share link. Use the memo instead.", { bad: true });
            const url = `${window.location.origin}/share/#d=${data}`;
            setLink(url);
            try { await navigator.clipboard.writeText(url); toast("Share link copied"); } catch { toast("Copy was blocked. Select the link and copy it.", { bad: true }); }
          })}><IconCopy />Share link</Button>
          {can && <Button variant="ghost" onClick={() => setWithdrawing(true)}>Withdraw sign-off</Button>}
        </div>
        {link && <div className="no-print mt-3"><p className="text-xs text-muted-foreground">Anyone with this link can read clause titles, ratings and decisions. It holds no contract text or notes, and it stays readable even if you later withdraw the sign-off.</p><p data-testid="share-link" className="mt-1 break-all font-mono text-xs"><a href={link} className="underline">{link}</a></p></div>}
      </Card>
      <Confirm open={withdrawing} onClose={() => setWithdrawing(false)} title="Withdraw the sign-off?" yes="Withdraw" onYes={() => act((x) => withdrawSignoff(x, c.id), "Sign-off withdrawn")}><p>Exports close until someone reads the contract and signs off again.</p></Confirm>
    </div>
  );
  return (
    <Card>
      <h2 className="text-xl">Reviewer sign-off</h2>
      <p className="mt-1 text-sm text-muted-foreground">Exports, print and share links open only after a signed-in reviewer confirms. {NOT_LEGAL_ADVICE}</p>
      {open.length > 0 && <ul className="mt-2">{open.map((x) => <li key={x.id}><Link href={`${contractHref(c.id)}#${x.id}`} className="flex min-h-11 items-center text-sm underline underline-offset-4">Clause {x.no} {x.title}: {RATING_LABEL[effective(c.findings[x.id], c.reviews[x.id])].toLowerCase()}, no decision</Link></li>)}</ul>}
      <label className="mt-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" disabled={!can} checked={confirmed} onChange={(e) => setTicked(e.target.checked ? print : "")} />I read every flagged clause and the decisions recorded against it.</label>
      {blockers.length > 0 && <ul aria-label="What blocks sign-off" className="mt-2 list-disc pl-5 text-sm text-amber">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
      <Button className="mt-3" disabled={!can || blockers.length > 0} onClick={() => act((x) => signOff(x, c.id, { confirmed, seen: print }), "Signed off")}>Sign off as {me(s)?.name}</Button>
    </Card>
  );
}

/** What the printer gets: the whole signed review, or a refusal. Never a clipped screen. */
export function PrintReport({ c }: { c: Contract }) {
  const ok = !!c.signoff;
  return (
    <div className="print-only" data-print-flow data-testid="print-report">
      <h1 className="text-2xl">{c.title}</h1>
      {!ok ? <p>This review is not signed off, so it cannot be printed. A reviewer signs off on the Sign-off tab first.</p> : <>
        <p>Other party: {c.counterparty || "not stated"} · Signed off by {c.signoff!.by}, {formatTime(c.signoff!.at)} · {c.engine.label}</p>
        <p><i>{NOT_LEGAL_ADVICE}</i></p>
        {clausesOf(c).map((x) => { const f = c.findings[x.id], r = c.reviews[x.id]; return (
          <section key={x.id} className="mt-4 border-t border-border pt-2">
            <h2 className="text-lg">{x.no}. {x.title}</h2>
            <p><b>{RATING_LABEL[effective(f, r)]}</b>{r.override ? ` (tool said ${RATING_LABEL[f.rating].toLowerCase()})` : ""} · {DECISION[r.disposition]}</p>
            {f.quote && <p className="whitespace-pre-wrap break-words">Quoted: <mark className="q">{f.quote}</mark></p>}
            <p>Why: {f.why}</p>
            {r.note && <p className="whitespace-pre-wrap break-words">Reviewer note: {r.note}</p>}
            {r.wording && <p className="whitespace-pre-wrap break-words">Proposed wording: {r.wording}</p>}
          </section>
        ); })}
      </>}
    </div>
  );
}
