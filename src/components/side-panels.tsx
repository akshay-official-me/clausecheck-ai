"use client";
import { Button } from "@/components/kit/ui";
import { IconDownload, IconPrint, RiskGlyph } from "@/components/kit/icons";
import { RATING_LABEL, RATING_ORDER } from "@/lib/review";
import type { AuditEvent, Rating } from "@/lib/types";

const COLOR: Record<Rating, string> = { high: "var(--risk-high)", medium: "var(--risk-medium)", low: "var(--risk-low)", info: "var(--risk-info)" };

export function SummaryPanel({ counts, total }: { counts: Record<Rating, number>; total: number }) {
  return (
    <section aria-labelledby="sum-h" className="no-print rounded-[8px] border border-border bg-card p-4">
      <h2 id="sum-h" className="eyebrow">Risk across {total} clauses</h2>
      <div role="img" aria-label={RATING_ORDER.map((r) => `${counts[r]} ${RATING_LABEL[r].toLowerCase()}`).join(", ")} className="mt-3 flex h-3 overflow-hidden rounded-[3px] bg-muted">
        {RATING_ORDER.map((r) => counts[r] > 0 && <span key={r} className="seg block h-full" style={{ width: `${(counts[r] / Math.max(total, 1)) * 100}%`, background: COLOR[r] }} />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {RATING_ORDER.map((r) => (
          <li key={r} className="flex items-center gap-2"><span style={{ color: COLOR[r] }}><RiskGlyph r={r} /></span><span className="font-mono text-base font-medium">{counts[r]}</span><span className="text-muted-foreground">{RATING_LABEL[r]}</span></li>
        ))}
      </ul>
    </section>
  );
}

export function SignoffPanel({ blockers, reviewer, setReviewer, confirmed, setConfirmed, onCsv, onPrint, onAuditCsv, signedAt }: {
  blockers: string[]; reviewer: string; setReviewer: (s: string) => void; confirmed: boolean; setConfirmed: (b: boolean) => void;
  onCsv: () => void; onPrint: () => void; onAuditCsv: () => void; signedAt: string;
}) {
  const ready = blockers.length === 0;
  return (
    <section id="signoff" aria-labelledby="so-h" className="no-print scroll-mt-4 rounded-[8px] border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="so-h" className="font-display text-xl">Reviewer sign-off</h2>
        {signedAt && ready && <span className="stamp badge badge-low">Signed off</span>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Nothing can be exported until a named person has decided every flagged clause.</p>
      <label htmlFor="rev" className="eyebrow mt-3 block">Reviewer name</label>
      <input id="rev" value={reviewer} maxLength={80} onChange={(e) => setReviewer(e.target.value)} className="mt-1 min-h-11 w-full rounded-[6px] border border-border bg-background px-3 text-sm" placeholder="Your name" autoComplete="off" />
      <label className="mt-3 flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-5 w-5" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I have read every flagged clause and its quoted evidence. This is not legal advice.</label>
      <div aria-live="polite" className="mt-2">
        {ready ? <p className="text-sm font-medium" style={{ color: "var(--risk-low)" }}>Ready to export.</p> : (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={!ready} onClick={onCsv}><IconDownload width={16} height={16} />Download review CSV</Button>
        <Button variant="outline" disabled={!ready} onClick={onPrint}><IconPrint width={16} height={16} />Print report</Button>
      </div>
      <Button variant="ghost" className="mt-1" onClick={onAuditCsv}>Download audit log CSV</Button>
    </section>
  );
}

export function AuditPanel({ log }: { log: AuditEvent[] }) {
  return (
    <section aria-labelledby="au-h" className="no-print rounded-[8px] border border-border bg-card p-4">
      <h2 id="au-h" className="font-display text-xl">Audit log</h2>
      {log.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nothing yet. Every review run, rating change, decision and export is recorded here, with who and when.</p> : (
        <div role="region" aria-label="Audit log entries" tabIndex={0} className="mt-2 max-h-72 overflow-y-auto pr-1 text-sm"><ol className="space-y-2">
          {[...log].reverse().map((e, i) => (
            <li key={`${e.at}-${i}`} className="border-l-2 border-border pl-3">
              <p className="font-mono text-xs text-muted-foreground">{e.at} · {e.actor}</p>
              <p><span className="font-medium">{e.action}</span>{e.detail ? `: ${e.detail}` : ""}</p>
            </li>
          ))}
        </ol></div>
      )}
    </section>
  );
}
