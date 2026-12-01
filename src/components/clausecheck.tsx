"use client";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Button } from "@/components/kit/ui";
import { ClauseCard, NO_REVIEW } from "@/components/clause-card";
import { PlaybookPanel, toE, toRule, type ERule } from "@/components/playbook-panel";
import { AuditPanel, SignoffPanel, SummaryPanel } from "@/components/side-panels";
import { useAISettings } from "@/lib/ai-settings";
import { SAMPLE_CONTRACT, SAMPLE_PLAYBOOK, SAMPLE_TITLE } from "@/lib/sample";
import { parseContract } from "@/lib/parse";
import { counts, effective, needsDisposition, RATING_LABEL, reviewAll, signoffBlockers, validateRules } from "@/lib/review";
import { reviewLive } from "@/lib/live";
import { auditCsv, NOT_LEGAL_ADVICE, reviewCsv, safeFileName } from "@/lib/exporter";
import type { AuditEvent, Clause, ClauseReview, Finding } from "@/lib/types";

const ONB_KEY = "clausecheck-onboarded";
const readOnb = () => { try { return localStorage.getItem(ONB_KEY) === "1"; } catch { return false; } };
const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
const DEMO_METHOD = "Rule-based playbook matcher (demo, not an AI model)";
type Filter = "all" | "todo" | "high" | "medium";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ClauseCheck() {
  const ai = useAISettings();
  const seen = useSyncExternalStore(() => () => {}, readOnb, () => false);
  const [override, setGuide] = useState<boolean | null>(null);
  const guide = override ?? !seen;
  const [contract, setContract] = useState(SAMPLE_CONTRACT);
  const [erules, setErules] = useState<ERule[]>(SAMPLE_PLAYBOOK.map(toE));
  const [clauses, setClauses] = useState<Clause[]>([]);
  const [findings, setFindings] = useState<Record<string, Finding>>({});
  const [ranRules, setRanRules] = useState(SAMPLE_PLAYBOOK);
  const [reviews, setReviews] = useState<Record<string, ClauseReview>>({});
  const [method, setMethod] = useState("");
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [runErr, setRunErr] = useState("");
  const [note, setNote] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [signedAt, setSignedAt] = useState("");
  const [log, setLog] = useState<AuditEvent[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const abort = useRef<AbortController | null>(null);

  const screened = clauses.length > 0;
  const live = ai.mode === "byok";
  const rv = (id: string) => reviews[id] ?? NO_REVIEW;
  const sum = useMemo(() => counts(clauses, findings, reviews), [clauses, findings, reviews]);
  const blockers = screened ? signoffBlockers({ clauses, findings, reviews, reviewer, confirmed, stale }) : [];
  const todo = clauses.filter((c) => needsDisposition(findings[c.id], reviews[c.id]) && rv(c.id).disposition === "pending").length;
  const actor = reviewer.trim() || "Reviewer";
  const addLog = (action: string, detail = "", who = actor) => setLog((l) => [...l, { at: stamp(), actor: who, action, detail }]);
  const dismiss = () => { setGuide(false); try { localStorage.setItem(ONB_KEY, "1"); } catch { /* private mode */ } };
  const touch = () => { if (screened) setStale(true); setConfirmed(false); setSignedAt(""); };

  const run = async () => {
    const parsed = parseContract(contract);
    const rules = erules.map(toRule);
    const errs = [...parsed.errors, ...validateRules(rules)];
    if (live && !ai.config) errs.push("Paste your API key in the AI mode panel, or switch to Demo mode.");
    setErrors(errs);
    if (errs.length) return;
    abort.current?.abort();
    const ac = new AbortController(); abort.current = ac;
    setRunErr(""); setNote(""); setBusy(true);
    try {
      const found = ai.config ? await reviewLive(ai.config, parsed.clauses, rules, ac.signal) : reviewAll(parsed.clauses, rules);
      const m = ai.config ? `LLM (${ai.config.provider}), quotes verified against the contract` : DEMO_METHOD;
      setClauses(parsed.clauses); setFindings(Object.fromEntries(found.map((f) => [f.clauseId, f]))); setRanRules(rules); setMethod(m);
      setReviews({}); setStale(false); setConfirmed(false); setSignedAt(""); setFilter("all");
      addLog("Review run", `${parsed.clauses.length} clauses, ${m}`, "System");
      setNote(`Reviewed ${parsed.clauses.length} clauses. Nothing is accepted yet: that is your job.`);
      setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setRunErr(e instanceof Error && e.name === "AbortError" ? "Review cancelled." : e instanceof Error ? e.message : "The review failed.");
    } finally { setBusy(false); }
  };

  const change = (c: Clause, patch: Partial<ClauseReview>) => {
    const cur = rv(c.id), f = findings[c.id];
    setReviews({ ...reviews, [c.id]: { ...cur, ...patch } });
    setConfirmed(false); setSignedAt("");
    if ("override" in patch && patch.override !== cur.override) addLog("Rating changed", `Clause ${c.no} ${c.title}: ${RATING_LABEL[effective(f, cur)]} to ${RATING_LABEL[patch.override ?? f.rating]}`);
    if (patch.disposition && patch.disposition !== cur.disposition) addLog(`Decision: ${patch.disposition === "pending" ? "cleared" : patch.disposition}`, `Clause ${c.no} ${c.title}`);
  };

  const copy = async (t: string) => {
    try { await navigator.clipboard.writeText(t); setNote("Fallback wording copied."); } catch { setNote("Copy is blocked in this browser. Select the wording and copy it by hand."); }
  };
  const state = () => ({ clauses, findings, reviews, rules: ranRules, reviewer, method, signedAt: signedAt || stamp(), contract: SAMPLE_TITLE });
  const sign = (kind: string) => { const at = stamp(); setSignedAt(at); addLog("Signed off", `${kind}, ${method}`); return at; };
  const exportCsv = () => { const at = sign("review CSV exported"); download(`${safeFileName(SAMPLE_TITLE)}-review.csv`, reviewCsv({ ...state(), signedAt: at }), "text/csv;charset=utf-8"); };
  const exportPrint = () => { sign("report printed"); setTimeout(() => window.print(), 80); };
  const exportAudit = () => { addLog("Audit log exported"); download(`${safeFileName(SAMPLE_TITLE)}-audit.csv`, auditCsv(log), "text/csv;charset=utf-8"); };

  const reset = () => { abort.current?.abort(); setContract(SAMPLE_CONTRACT); setErules(SAMPLE_PLAYBOOK.map(toE)); setClauses([]); setFindings({}); setReviews({}); setStale(false); setErrors([]); setRunErr(""); setConfirmed(false); setSignedAt(""); setReviewer(""); setLog([]); setNote("Sample restored."); };
  const shown = clauses.filter((c) => { const f = findings[c.id], r = effective(f, reviews[c.id]); return filter === "all" || (filter === "todo" ? needsDisposition(f, reviews[c.id]) && rv(c.id).disposition === "pending" : r === filter); });

  return (
    <div className="space-y-8">
      <div className="no-print grid grid-cols-[minmax(0,1fr)] items-center gap-8 border-b border-border pb-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <p className="eyebrow">Contract review · a person signs off</p>
          <h1 className="mt-2 text-4xl font-medium leading-[1.08] sm:text-5xl">Every risky clause, <span className="italic text-accent">quoted exactly,</span> with the fallback ready.</h1>
          <p className="mt-4 max-w-prose text-base text-muted-foreground">Check a vendor contract against your own playbook. Each flag shows the words from the contract that triggered it, why they matter, and wording you could propose instead. You decide; the tool never signs anything.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={() => { dismiss(); run(); }} disabled={busy}>{busy ? "Reviewing…" : screened ? "Run the review again" : "Review the sample contract"}</Button>
            <Button variant="outline" onClick={reset}>Restore sample</Button>
          </div>
        </div>
        <svg aria-hidden viewBox="0 0 360 240" className="hidden w-full max-w-md justify-self-end lg:block">
          <rect x="30" y="14" width="230" height="212" rx="6" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
          <rect x="30" y="14" width="22" height="212" rx="6" fill="var(--muted)" />
          {[40, 64, 88, 112, 136, 160, 184, 208].map((y, i) => <rect key={y} x="70" y={y - 8} width={i % 3 === 2 ? 120 : 170} height="6" rx="3" fill="var(--border)" />)}
          <rect x="30" y="68" width="6" height="30" fill="var(--risk-high)" /><rect x="30" y="140" width="6" height="22" fill="var(--risk-medium)" /><rect x="30" y="184" width="6" height="22" fill="var(--risk-low)" />
          <rect x="66" y="74" width="178" height="14" rx="2" fill="var(--bad-bg)" /><path d="M66 92q4-4 8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0" stroke="var(--risk-high)" fill="none" strokeWidth="1.4" />
          <g className="rise"><rect x="190" y="120" width="160" height="96" rx="8" fill="var(--card)" stroke="var(--primary)" strokeWidth="1.6" />
            <rect x="204" y="134" width="56" height="16" rx="3" fill="var(--bad-bg)" /><path d="M214 137l5 9h-10z" fill="var(--risk-high)" /><rect x="226" y="140" width="28" height="4" rx="2" fill="var(--bad-fg)" />
            <rect x="204" y="160" width="132" height="5" rx="2.5" fill="var(--border)" /><rect x="204" y="172" width="104" height="5" rx="2.5" fill="var(--border)" />
            <rect x="204" y="188" width="70" height="16" rx="3" fill="none" stroke="var(--primary)" strokeDasharray="3 3" /></g>
        </svg>
      </div>

      <p role="note" className="no-print rounded-[6px] border border-border bg-muted px-4 py-3 text-sm"><strong>Not legal advice.</strong> {NOT_LEGAL_ADVICE.replace("Not legal advice. ", "")} The sample contract and both companies are fictional.</p>

      {guide && (
        <section aria-labelledby="g-h" className="no-print rise rounded-[8px] border border-border bg-card p-5">
          <h2 id="g-h" className="font-display text-2xl">Review a contract in 30 seconds</h2>
          <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 text-sm md:grid-cols-3">
            <li><span className="eyebrow">1 · Read</span><p className="mt-1">A fictional vendor contract (Cloudvane Systems and Northfield Dental Group) is loaded. Paste your own below if you like.</p></li>
            <li><span className="eyebrow">2 · Check</span><p className="mt-1">The demo checker matches each clause to your playbook and rates it, quoting the exact sentence. It is a rule-based matcher, not an AI model.</p></li>
            <li><span className="eyebrow">3 · Decide</span><p className="mt-1">Accept, negotiate with the suggested fallback, or escalate each flagged clause. Then sign off to export.</p></li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => { dismiss(); run(); }} disabled={busy}>Review the sample contract</Button>
            <Button variant="ghost" onClick={dismiss}>Dismiss guide</Button>
          </div>
        </section>
      )}

      {errors.length > 0 && <div role="alert" className="no-print rounded-[6px] border px-4 py-3 text-sm" style={{ background: "var(--bad-bg)", color: "var(--bad-fg)", borderColor: "var(--risk-high)" }}><p className="font-semibold">Fix this to continue:</p><ul className="list-disc pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      {runErr && <div role="alert" className="no-print rounded-[6px] border px-4 py-3 text-sm" style={{ background: "var(--bad-bg)", color: "var(--bad-fg)", borderColor: "var(--risk-high)" }}>{runErr} Your contract and playbook are unchanged. <button className="underline" onClick={run}>Try again</button></div>}
      <p role="status" aria-live="polite" className="no-print min-h-5 text-sm text-muted-foreground">{note}</p>
      {screened && <a href="#signoff" className="no-print inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4 lg:hidden">Jump to sign-off ↓</a>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="min-w-0 space-y-6">
          <details open={!screened} className="no-print rounded-[8px] border border-border bg-card p-4" key={screened ? "closed" : "open"}>
            <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-medium"><span className="font-display text-xl">Contract text</span><span className="eyebrow">{contract === SAMPLE_CONTRACT ? "Sample · fictional" : "Your text"}</span></summary>
            <label htmlFor="contract" className="sr-only">Contract text, one numbered clause per heading</label>
            <textarea id="contract" rows={12} value={contract} maxLength={45000} onChange={(e) => { setContract(e.target.value); touch(); }}
              className="mt-3 w-full rounded-[6px] border border-border bg-background p-3 font-mono text-xs leading-relaxed" spellCheck={false} />
            <p className="mt-2 text-xs text-muted-foreground">Start each clause with a number and title, such as &quot;9. Limitation of Liability&quot;. Text stays in this tab; nothing is uploaded in demo mode. Use fictional or non-sensitive text in a public demo.</p>
          </details>

          {!screened ? (
            <div className="rounded-[8px] border border-dashed border-border p-8 text-center">
              <h2 className="font-display text-2xl">No review yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Press &quot;Review the sample contract&quot;. You will see each clause rated against the playbook, with the exact quote and a suggested fallback.</p>
            </div>
          ) : (
            <section id="results" aria-labelledby="res-h" className="scroll-mt-4 space-y-4">
              <div className="no-print flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="res-h" className="font-display text-2xl">{SAMPLE_TITLE}</h2>
                  <p className="eyebrow mt-1">{method}</p>
                </div>
                <div role="group" aria-label="Show clauses" className="flex flex-wrap gap-2">
                  {([["all", "All"], ["todo", `Needs decision (${todo})`], ["high", "High"], ["medium", "Medium"]] as const).map(([id, l]) => (
                    <Button key={id} variant={filter === id ? "primary" : "outline"} aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</Button>
                  ))}
                </div>
              </div>
              {stale && <p role="status" className="no-print rounded-[6px] border px-3 py-2 text-sm" style={{ background: "var(--warn-bg)", color: "var(--warn-fg)", borderColor: "var(--risk-medium)" }}>The contract or playbook changed after this review. Run the review again before you sign off.</p>}
              {shown.length === 0 && <p className="rounded-[6px] border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No clauses match this filter.</p>}
              <div className="space-y-4">
                {shown.map((c) => <ClauseCard key={c.id} clause={c} finding={findings[c.id]} review={rv(c.id)} rule={ranRules.find((r) => r.id === findings[c.id].ruleId)} onChange={(p) => change(c, p)} onCopy={copy} />)}
              </div>
            </section>
          )}
          <PlaybookPanel rules={erules} onChange={(r) => { setErules(r); touch(); setLog((l) => (l[l.length - 1]?.action === "Playbook edited" ? l : [...l, { at: stamp(), actor, action: "Playbook edited", detail: "Run the review again to apply" }])); }} onReset={() => { setErules(SAMPLE_PLAYBOOK.map(toE)); touch(); setNote("Sample playbook restored."); }} />
        </div>

        <aside aria-label="Review tools" className="space-y-4 lg:sticky lg:top-4">
          {screened && <SummaryPanel counts={sum} total={clauses.length} />}
          <AIModePanel demoText="Demo mode is a rule-based checker: it matches the phrases in your playbook and quotes the sentence it found. It is labelled as such everywhere and never pretends to be AI." liveText="The model reads every clause. A quote it gives that is not in the clause scores 0, and the clause is sent to you." />
          {screened ? (
            <SignoffPanel blockers={blockers} reviewer={reviewer} setReviewer={(s) => { setReviewer(s); setSignedAt(""); }} confirmed={confirmed} setConfirmed={(b) => { setConfirmed(b); setSignedAt(""); }} onCsv={exportCsv} onPrint={exportPrint} onAuditCsv={exportAudit} signedAt={signedAt} />
          ) : (
            <section className="no-print rounded-[8px] border border-border bg-card p-4"><h2 className="font-display text-xl">Reviewer sign-off</h2><p className="mt-1 text-sm text-muted-foreground">Appears after a review. Export is locked until a named person decides every flagged clause.</p></section>
          )}
          <AuditPanel log={log} />
        </aside>
      </div>

      {screened && (
        <section className="print-only" aria-hidden>
          <h1>Contract review: {SAMPLE_TITLE}</h1>
          <p>{NOT_LEGAL_ADVICE}</p>
          <p>Method: {method}. Reviewed by {reviewer.trim() || "(unsigned)"}{signedAt ? `, signed off ${signedAt}` : ""}.</p>
          <ul>{clauses.map((c) => { const f = findings[c.id], r = rv(c.id); return <li key={c.id}><strong>{c.no}. {c.title}</strong> · {RATING_LABEL[effective(f, r)]} · {r.disposition === "pending" ? "no decision needed" : r.disposition}{f.quote ? <><br />Evidence: “{f.quote}”</> : null}{r.note ? <><br />Note: {r.note}</> : null}</li>; })}</ul>
        </section>
      )}
    </div>
  );
}
