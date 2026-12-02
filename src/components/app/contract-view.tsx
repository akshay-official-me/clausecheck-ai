"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, IconTrash } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Dialog, Empty, Field, fieldCls, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { applyRun, basisOf, contractHref, deleteContract, mergeReviews, saveTextEdit, setArchived, toggleStar, updateDetails, type Run } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/dates";
import { allowed, KINDS, MAX } from "@/lib/db";
import { clausesOf, isStale, openClauses, ratingCounts, statusOf } from "@/lib/derive";
import { effective, RATING_LABEL, RATING_ORDER } from "@/lib/review";
import { parseContract } from "@/lib/parse";
import type { Contract } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { ClauseCard } from "./clause-card";
import { LimitedInput } from "./limited";
import { LongText } from "./long-text";
import { RoleNote, SampleChip, StatusChip } from "./parts";
import { PrintReport, SignoffPanel } from "./signoff";
import { ReviewStatus, useReview } from "./use-review";
import { useAct, useWorkspace } from "./workspace";

const TABS = [["clauses", "Clauses"], ["text", "Contract text"], ["signoff", "Sign-off"], ["history", "History"]] as const;
const FILTERS = [["all", "All"], ["open", "Needs decision"], ["high", "High"], ["medium", "Medium"]] as const;
type Waiting = { run: Run & { text: string; from: string }; lost: string[] };

export function ContractView({ id }: { id: string }) {
  const { s } = useWorkspace();
  if (!Object.hasOwn(s.contracts, id)) return <><PageHeader title="Contract" /><Empty title="That contract is not here" body="It may have been deleted, or the link is old." action={<Link href="/app/contracts/" className={linkCls}>All contracts</Link>} /></>;
  return <View c={s.contracts[id]} />;
}

function View({ c }: { c: Contract }) {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const tab = TABS.find(([k]) => k === params.get("tab"))?.[0] ?? "clauses";
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [details, setDetails] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const reviewer = useReview();
  const edit = allowed(s, "edit") && !c.archived;
  const clauses = clausesOf(c);
  const counts = ratingCounts(c);
  const open = openClauses(c);
  const stale = isStale(s, c);
  const shown = clauses.filter((x) => filter === "all" || (filter === "open" ? open.some((o) => o.id === x.id) : effective(c.findings[x.id], c.reviews[x.id]) === filter));
  // A citation link points at one clause; make sure it is on screen once the list is drawn.
  useEffect(() => { const h = window.location.hash.slice(1); if (h) document.getElementById(h)?.scrollIntoView(); }, [tab]);

  const apply = (w: Waiting, agreed: string[]) => act((x) => applyRun(x, c.id, w.run, agreed), "Review replaced. Check it and decide again where asked.");
  const rerun = (useRules = false) => {
    const now = latest().contracts[c.id];
    if (!now) return;
    const text = now.textEdit ?? now.text, from = basisOf(now);
    reviewer.run(text, (r) => {
      const fresh = latest().contracts[c.id];
      if (!fresh || basisOf(fresh) !== from) return toast("The contract changed while it was being reviewed. Nothing was replaced. Run it again.", { bad: true });
      const w = { run: { ...r, text, from }, lost: mergeReviews(fresh, text, r.findings).lost };
      if (w.lost.length) setWaiting(w); else apply(w, []);
    }, useRules);
  };
  const draft = c.textEdit ?? c.text;
  return (
    <>
      <PrintReport c={c} />
      <div className="no-print">
        <PageHeader title={c.title} actions={<>
          {allowed(s, "edit") && <Button variant="outline" aria-pressed={c.starred} onClick={() => act((x) => toggleStar(x, c.id))}><Icon name="star" size={16} filled={c.starred} />{c.starred ? "Starred" : "Star"}</Button>}
          {edit && <Button variant="outline" onClick={() => setDetails(true)}>Edit details</Button>}
          {allowed(s, "edit") && <Button variant="outline" onClick={() => act((x) => setArchived(x, [c.id], !c.archived), c.archived ? "Restored. A fresh sign-off is needed." : "Archived", true)}>{c.archived ? "Restore" : "Archive"}</Button>}
          {allowed(s, "admin") && <Button variant="ghost" onClick={() => setDeleting(true)}><IconTrash />Delete</Button>}
        </>} />
        <p className="-mt-3 mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><StatusChip status={statusOf(s, c)} />{c.counterparty || "Other party not stated"} · {c.kind} · received {formatDate(c.date)}{c.isSample && <SampleChip />}</p>
        <RoleNote need="edit" />
        {c.archived && <Note tone="amber" className="mb-3">Archived: read only. Restore it to change anything.</Note>}
        {stale && !c.archived && (
          <Note tone="amber" className="mb-3">
            <p><b>{c.textEdit !== undefined ? "The text has unreviewed edits." : "The playbook changed since this review."}</b> Decisions below refer to the earlier review, and sign-off is closed until you run it again.</p>
            <Button variant="outline" className="mt-2" disabled={!edit || reviewer.busy} onClick={() => rerun()}>Run the review again</Button>
          </Note>
        )}
        <ReviewStatus r={reviewer} onRetry={() => rerun()} onRules={() => rerun(true)} />
        <nav aria-label="Contract sections" className="mb-4 mt-3 flex flex-wrap gap-1 border-b border-border">
          {TABS.map(([k, label]) => <Link key={k} href={contractHref(c.id, k)} scroll={false} aria-current={tab === k ? "page" : undefined} className={cn("flex min-h-11 items-center border-b-[3px] px-3 text-sm", tab === k ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}{k === "clauses" && open.length > 0 && <span className="ml-1.5 rounded border border-amber/50 px-1 font-mono text-[11px] text-amber">{open.length}<span className="sr-only"> need a decision</span></span>}</Link>)}
        </nav>

        {tab === "clauses" && <>
          <p className="text-xs text-muted-foreground">{c.engine.label} · {formatTime(c.ranAt)}</p>
          <ul aria-label="Ratings" className="mt-2 flex flex-wrap gap-2">{RATING_ORDER.map((r) => <li key={r} className={`badge badge-${r}`}>{counts[r]} {RATING_LABEL[r].toLowerCase()}</li>)}</ul>
          <div role="group" aria-label="Filter clauses" className="mt-3 flex flex-wrap gap-2">{FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("min-h-11 min-w-11 rounded-lg border px-3 text-sm", filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>{label}</button>)}</div>
          {shown.length === 0 ? <div className="mt-3"><Empty title="No clauses match" body={filter === "open" ? "Every flagged clause has a decision. Go to Sign-off." : "Nothing has this rating."} action={<Button variant="outline" onClick={() => setFilter("all")}>Show all</Button>} /></div> : <div className="mt-3 space-y-3">{shown.map((x) => <ClauseCard key={x.id} c={c} clause={x} />)}</div>}
        </>}

        {tab === "text" && (
          <Card>
            <Field label="Contract text" hint="Edits are kept as you type and take effect when you run the review again.">
              <LongText printId="print-text" disabled={!edit || reviewer.busy} rows={20} spellCheck={false} limit={MAX.chars} value={draft} onValue={(v) => act((x) => saveTextEdit(x, c.id, v))} className={`${fieldCls} font-mono text-[12.5px] leading-relaxed`} /></Field>
            {parseContract(draft).notes.map((t) => <Note key={t} tone="amber" className="mt-2">{t}</Note>)}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={!edit || reviewer.busy} onClick={() => rerun()}>Run the review again</Button>
              {c.textEdit !== undefined && <Button variant="ghost" disabled={!edit || reviewer.busy} onClick={() => setDiscarding(true)}>Discard my edits</Button>}
            </div>
          </Card>
        )}
        {tab === "signoff" && <SignoffPanel c={c} />}
        {tab === "history" && <History id={c.id} />}
      </div>

      <DetailsDialog c={c} open={details} onClose={() => setDetails(false)} />
      <Confirm open={deleting} onClose={() => setDeleting(false)} title="Delete this contract?" yes="Delete" onYes={() => { if (act((x) => deleteContract(x, c.id), "Deleted", true)) router.push("/app/contracts/"); }}><p>The text, decisions, notes and wording go with it. You can undo straight afterwards, without the sign-off.</p></Confirm>
      <Confirm open={discarding} onClose={() => setDiscarding(false)} title="Discard your text edits?" yes="Discard edits" onYes={() => act((x) => saveTextEdit(x, c.id, null), "Edits discarded")}><p>The text goes back to the last reviewed version. What you typed cannot be brought back.</p></Confirm>
      <Dialog open={!!waiting} onClose={() => setWaiting(null)} title="Replace the review?">
        <p className="text-sm">These cannot be carried over to the new review:</p>
        <ul className="mt-2 max-h-60 list-disc overflow-y-auto pl-5 text-sm">{waiting?.lost.map((t, i) => <li key={i}>{t}</li>)}</ul>
        <p className="mt-2 text-sm text-muted-foreground">Notes and wording on clauses that still exist are kept.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => setWaiting(null)}>Keep my current review</Button><Button variant="danger" onClick={() => { const w = waiting!; setWaiting(null); apply(w, w.lost); }}>Replace and drop these</Button></div>
      </Dialog>
    </>
  );
}

function DetailsDialog({ c, open, onClose }: { c: Contract; open: boolean; onClose: () => void }) {
  return <Dialog open={open} onClose={onClose} title="Contract details">{open && <DetailsForm c={c} onClose={onClose} />}</Dialog>;
}
function DetailsForm({ c, onClose }: { c: Contract; onClose: () => void }) {
  const act = useAct();
  const [f, setF] = useState({ title: c.title, counterparty: c.counterparty, kind: c.kind, date: c.date });
  return (
    <form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (act((x) => updateDetails(x, c.id, f), "Details saved", true)) onClose(); }}>
      <Field label="Title"><LimitedInput value={f.title} limit={MAX.title} onValue={(title) => setF((x) => ({ ...x, title }))} className={fieldCls} /></Field>
      <Field label="Other party"><LimitedInput value={f.counterparty} limit={MAX.counterparty} onValue={(counterparty) => setF((x) => ({ ...x, counterparty }))} className={fieldCls} /></Field>
      <Field label="Type"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={fieldCls}>{[...new Set([...KINDS, f.kind])].map((k) => <option key={k}>{k}</option>)}</select></Field>
      <Field label="Date received"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={fieldCls} /></Field>
      <p className="text-xs text-muted-foreground">Saving a change withdraws any sign-off.</p>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Save details</Button></div>
    </form>
  );
}
function History({ id }: { id: string }) {
  const { s } = useWorkspace();
  const rows = s.audit.filter((a) => a.contract === id).reverse();
  if (!rows.length) return <Empty title="No history yet" body="Decisions, edits and sign-offs on this contract are listed here." />;
  return <ol className="space-y-2">{rows.map((a) => <li key={a.id}><Card><p className="break-words text-sm">{a.detail}</p><p className="font-mono text-[11px] text-muted-foreground">{formatTime(a.at)} · {a.actor} · {a.type}</p></Card></li>)}</ol>;
}
