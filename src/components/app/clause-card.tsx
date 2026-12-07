"use client";
import { useState } from "react";
import { useToast } from "@/components/kit/toast";
import { Button, Chip, fieldCls, Field } from "@/components/kit/ui";
import { IconCopy } from "@/components/kit/icons";
import { setDisposition, setNote, setOverride, setWording } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { allowed, MAX } from "@/lib/db";
import { reviewOf } from "@/lib/derive";
import { effective, needsDisposition, RATING_LABEL, RATING_ORDER } from "@/lib/review";
import type { Clause, Contract, Disposition, Finding, Rating } from "@/lib/types";
import { LimitedArea } from "./limited";
import { RiskBadge } from "./parts";
import { useAct, useWorkspace } from "./workspace";

const CHOICES: [Disposition, string, string][] = [["accept", "Accept", "as is"], ["negotiate", "Negotiate", "with fallback"], ["escalate", "Escalate", "to counsel"]];
const STAMP = { accept: "Accepted", negotiate: "To negotiate", escalate: "To counsel" } as const;
/** How the rating was reached, in words. No invented confidence score. */
export function basis(f: Finding): string {
  if (f.unverified) return "Unverified: no checked quote. Read this clause yourself.";
  if (f.by === "llm") return f.quote ? "Model reading. The quote was found word for word in this clause." : "Model reading. It matched no playbook rule.";
  if (!f.ruleId) return "No playbook rule applies.";
  if (f.matched) return f.rating === "low" ? `Protective wording found: “${f.matched}”.` : `Exact playbook phrase found: “${f.matched}”.`;
  return "Rated because none of the playbook’s protective wording was found. Weaker evidence than a phrase match.";
}
function Text({ clause, quote }: { clause: Clause; quote: string }) {
  const at = quote ? clause.text.indexOf(quote) : -1;
  if (at < 0) return <p className="clause-text whitespace-pre-wrap break-words">{clause.text}</p>;
  return <p className="clause-text whitespace-pre-wrap break-words">{clause.text.slice(0, at)}<span className="sr-only">Quoted evidence starts: </span><mark className="q">{quote}</mark><span className="sr-only"> Quoted evidence ends.</span>{clause.text.slice(at + quote.length)}</p>;
}
export function ClauseCard({ c, clause }: { c: Contract; clause: Clause }) {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const f = c.findings[clause.id], r = reviewOf(c, clause.id);
  const rating = effective(f, r);
  const rule = c.ran.find((x) => x.id === f.ruleId);
  const ref = { c: c.id, k: clause.id };
  const flagged = needsDisposition(f, r);
  const decide = !c.archived && allowed(s, "decide"), edit = !c.archived && allowed(s, "edit");
  const [more, setMore] = useState(() => !!(r.note || r.wording));
  const noteRequired = !r.note && !!(r.override || (flagged && r.disposition === "accept" && rating === "high"));
  // Empty fields stay folded unless a note is required. Once open, only the person closes it, so deleting text cannot hide it mid-edit.
  if (noteRequired && !more) setMore(true);
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy was blocked by the browser. Select the text and copy it.", { bad: true }); } };
  return (
    <article id={clause.id} aria-labelledby={`${clause.id}-h`} data-r={rating} className="clause ticket scroll-mt-20 p-4 pl-5" style={{ borderLeftWidth: 5, borderLeftColor: `var(--risk-${rating})` }}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={`${clause.id}-h`} className="min-w-0 flex-1 basis-52 break-words text-xl">{clause.no}. {clause.title}</h2>
        <RiskBadge r={rating} />
        {r.override && <Chip>Changed by a person: tool said {RATING_LABEL[f.rating].toLowerCase()}</Chip>}
        {f.unverified && <Chip tone="marker">Unverified</Chip>}
      </div>
      {flagged && r.disposition !== "pending" && <p aria-hidden key={r.disposition} className="stamp seal">{STAMP[r.disposition]}</p>}
      <div className="mt-3"><Text clause={clause} quote={f.quote} /></div>
      <p className="mt-3 text-sm"><b>Why:</b> {f.why}</p>
      <p className="mt-1 text-xs text-muted-foreground">{basis(f)}</p>
      {rule && (
        <details className="mt-2 text-sm" open={flagged}>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Playbook position: {rule.topic}</summary>
          <p>{rule.standard}</p>
          {(rating === "high" || rating === "medium") && rule.fallback && (
            <div className="fallback mt-2">
              <p className="eyebrow">Suggested fallback · draft for counsel</p>
              <p className="clause-text mt-1">{rule.fallback}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => copy(rule.fallback)}><IconCopy />Copy fallback</Button>
                {edit && !r.wording && <Button variant="ghost" onClick={() => act((x) => setWording(x, ref, rule.fallback.slice(0, MAX.wording)), "Fallback copied into your wording", true)}>Start my wording from this</Button>}
              </div>
            </div>
          )}
        </details>
      )}
      <details className="mt-2" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Add a note or your own wording</summary>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={r.override || (flagged && r.disposition === "accept" && rating === "high") ? "Reviewer note (required)" : "Reviewer note"}><LimitedArea disabled={!edit} rows={3} limit={MAX.note} value={r.note} onValue={(v) => act((x) => setNote(x, ref, v))} className={fieldCls} /></Field>
          <Field label="Your proposed wording"><LimitedArea disabled={!edit} rows={3} limit={MAX.wording} value={r.wording} onValue={(v) => act((x) => setWording(x, ref, v))} className={fieldCls} /></Field>
        </div>
      </details>
      <Field label="Your rating" className="mt-2 max-w-xs"><select disabled={!decide} value={rating} onChange={(e) => act((x) => setOverride(x, ref, e.target.value as Rating), "Rating changed", true)} className={fieldCls}>{RATING_ORDER.map((k) => <option key={k} value={k}>{RATING_LABEL[k]}{k === f.rating ? " (tool)" : ""}</option>)}</select></Field>
      {flagged && (
        <div role="group" aria-label={`Decision for clause ${clause.no}`} className="decide-bar">
          {CHOICES.map(([d, short, rest]) => <button key={d} type="button" disabled={!decide} aria-pressed={r.disposition === d} onClick={() => act((x) => setDisposition(x, ref, r.disposition === d ? "pending" : d), r.disposition === d ? "Decision cleared" : "Decision saved", true)}
            className={cn("min-h-11 rounded-lg border px-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:px-4", r.disposition === d ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>{short}<span className="hidden sm:inline"> {rest}</span></button>)}
        </div>
      )}
    </article>
  );
}
