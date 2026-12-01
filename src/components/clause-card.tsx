"use client";
import { RiskGlyph, IconCopy } from "@/components/kit/icons";
import { Button } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { RATING_LABEL, RATING_ORDER, effective, needsDisposition } from "@/lib/review";
import type { Clause, ClauseReview, Disposition, Finding, Rating, Rule } from "@/lib/types";

export const NO_REVIEW: ClauseReview = { disposition: "pending", note: "" };
const DISPS: { id: Exclude<Disposition, "pending">; label: string }[] = [
  { id: "accept", label: "Accept as is" },
  { id: "negotiate", label: "Negotiate with fallback" },
  { id: "escalate", label: "Escalate to counsel" },
];

function Quoted({ text, quote }: { text: string; quote: string }) {
  const i = quote ? text.indexOf(quote) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="q">{quote}</mark>{text.slice(i + quote.length)}</>;
}

export function ClauseCard({ clause, finding, review, rule, onChange, onCopy }: {
  clause: Clause; finding: Finding; review: ClauseReview; rule?: Rule;
  onChange: (patch: Partial<ClauseReview>) => void; onCopy: (text: string) => void;
}) {
  const r = effective(finding, review);
  const gated = needsDisposition(finding, review);
  const open = r === "high" || r === "medium";
  const hid = `h-${clause.id}`;
  const controls = (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`rt-${clause.id}`} className="eyebrow block">Your rating</label>
          <select id={`rt-${clause.id}`} value={r} onChange={(e) => { const v = e.target.value as Rating; onChange({ override: v === finding.rating ? undefined : v }); }}
            className="mt-1 min-h-11 rounded-[6px] border border-border bg-background px-2 text-sm">
            {RATING_ORDER.map((x) => <option key={x} value={x}>{RATING_LABEL[x]}</option>)}
          </select>
        </div>
        {gated && (
          <div role="group" aria-label={`Decision for clause ${clause.no}`} className="flex flex-wrap gap-2">
            {DISPS.map((d) => (
              <Button key={d.id} variant={review.disposition === d.id ? "primary" : "outline"} aria-pressed={review.disposition === d.id} onClick={() => onChange({ disposition: review.disposition === d.id ? "pending" : d.id })}>{d.label}</Button>
            ))}
          </div>
        )}
      </div>
      <div>
        <label htmlFor={`nt-${clause.id}`} className="eyebrow block">Reviewer note{finding.rating !== r || (review.disposition === "accept" && r === "high") ? " (required)" : ""}</label>
        <textarea id={`nt-${clause.id}`} rows={2} maxLength={400} value={review.note} onChange={(e) => onChange({ note: e.target.value })}
          className="mt-1 w-full rounded-[6px] border border-border bg-background px-3 py-2 text-sm" placeholder="Why you accepted, changed or escalated this clause" />
      </div>
    </div>
  );
  return (
    <article aria-labelledby={hid} data-r={r} className="clause rise rounded-[8px] border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="eyebrow">Clause {clause.no}</span>
        <h3 id={hid} className="font-display text-xl font-medium leading-tight">{clause.title}</h3>
        <span className={cn("badge ml-auto", `badge-${r}`)}><RiskGlyph r={r} />{RATING_LABEL[r]}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
        {rule && <span>Playbook: {rule.topic}</span>}
        {review.override && review.override !== finding.rating && <span className="font-medium">Rating changed by reviewer (tool said {RATING_LABEL[finding.rating].toLowerCase()})</span>}
        {finding.unverified && <span className="badge badge-medium">Quote not verified</span>}
      </div>
      <p className="clause-text mt-3 whitespace-pre-line"><Quoted text={clause.text} quote={finding.quote} /></p>
      {finding.quote && <p className="mt-2 text-xs text-muted-foreground">Highlighted text is copied exactly from the contract.</p>}
      <p className="mt-3 text-sm"><span className="font-semibold">{finding.rating === "info" ? "Note: " : "Why: "}</span>{finding.why}</p>
      {open && rule && (
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          <div>
            <p className="eyebrow">Playbook position</p>
            <p className="mt-1 text-sm">{rule.standard}</p>
          </div>
          <div className="fallback">
            <p className="eyebrow">Suggested fallback · draft for counsel</p>
            <p className="clause-text mt-1 !text-[15px]">{rule.fallback}</p>
            <Button variant="outline" className="mt-2" onClick={() => onCopy(rule.fallback)}><IconCopy width={16} height={16} />Copy fallback<span className="sr-only"> for clause {clause.no}</span></Button>
          </div>
        </div>
      )}
      {gated ? controls : (
        <details className="mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent underline underline-offset-4">Change rating or add a note</summary>
          {controls}
        </details>
      )}
    </article>
  );
}
