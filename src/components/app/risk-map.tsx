"use client";
import { cn } from "@/lib/cn";
import { clausesOf, openClauses, reviewOf } from "@/lib/derive";
import { effective, needsDisposition, RATING_LABEL, RATING_ORDER } from "@/lib/review";
import type { Contract } from "@/lib/types";

/**
 * The contract drawn as a document: one column per clause, as wide as the clause is long, taller the riskier it is.
 * Hatched means still waiting for a decision. Pointer shortcut only; the clause index is the keyboard route.
 */
export function RiskMap({ c, current, onPick, small }: { c: Contract; current?: string; onPick?: (id: string) => void; small?: boolean }) {
  const clauses = clausesOf(c);
  const open = new Set(openClauses(c).map((x) => x.id));
  const rate = (id: string) => effective(c.findings[id], c.reviews[id]);
  const flagged = clauses.filter((x) => c.findings[x.id] && needsDisposition(c.findings[x.id], reviewOf(c, x.id))).length;
  const label = `Contract map: ${RATING_ORDER.map((r) => `${clauses.filter((x) => rate(x.id) === r).length} ${RATING_LABEL[r].toLowerCase()}`).join(", ")}. ${Math.max(0, flagged - open.size)} of ${flagged} flagged clauses decided.`;
  return (
    <>
    <div role="img" aria-label={label} className={cn("map", small ? "map-small" : "map-full")}>
      {clauses.map((x) => (
        <span key={x.id} aria-hidden data-r={rate(x.id)} data-open={open.has(x.id) || undefined} data-on={x.id === current || undefined} title={`${x.no}. ${x.title}`}
          onClick={onPick && (() => onPick(x.id))} className={cn(onPick && "cursor-pointer")} style={{ flexGrow: Math.max(60, x.text.length) }}><i />{!small && <b>{x.no}</b>}</span>
      ))}
    </div>
    {!small && <p aria-hidden className="map-key">{RATING_ORDER.map((r) => <span key={r} data-r={r}><i />{RATING_LABEL[r]}</span>)}<span data-r="open"><i />Striped: needs decision</span></p>}
    </>
  );
}
