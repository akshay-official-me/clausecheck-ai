"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Note } from "@/components/kit/ui";
import type { Run } from "@/lib/actions";
import { useAISettings } from "@/lib/ai-settings";
import { activeRules } from "@/lib/derive";
import { reviewLive } from "@/lib/live";
import { DEFAULT_MODELS } from "@/lib/llm";
import { parseContract } from "@/lib/parse";
import { reviewAll, validateRules } from "@/lib/review";
import { RULES_ENGINE } from "@/lib/seed";
import { latest } from "@/lib/use-db";

type Status = { state: "idle" } | { state: "running"; done: number; total: number; live: boolean; chars: number; at: string } | { state: "failed"; errors: string[]; live: boolean };
export type Reviewer = ReturnType<typeof useReview>;

/** Runs a review of some text against the playbook as saved at the moment of the click. Saves nothing itself. */
export function useReview() {
  const ai = useAISettings();
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const cancel = useCallback(() => { abort.current?.abort(); abort.current = null; setStatus({ state: "idle" }); }, []);
  const run = async (text: string, done: (r: Run) => void, useRules = false) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const rules = activeRules(latest());
    const parsed = parseContract(text);
    const cfg = useRules ? null : ai.config;
    const errors = [...parsed.errors, ...validateRules(rules)];
    if (!useRules && ai.mode === "byok" && !cfg) errors.push("Paste your API key, or switch back to demo mode.");
    if (errors.length) return setStatus({ state: "failed", errors, live: !!cfg });
    const total = parsed.clauses.length;
    const show = (n: number, chars: number) => setStatus({ state: "running", done: n, total, live: !!cfg, chars, at: parsed.clauses[Math.min(n, total - 1)].title });
    show(0, 0);
    try {
      let result: Run;
      if (cfg) {
        const findings = await reviewLive(cfg, parsed.clauses, rules, ac.signal, (r) => { if (!ac.signal.aborted) show(Math.min(total, (r.match(/"clauseId"/g) ?? []).length), r.length); });
        result = { findings, ran: rules, engine: { mode: "llm", label: `AI model (${cfg.provider} ${cfg.model || DEFAULT_MODELS[cfg.provider]}), quotes checked against the text`.slice(0, 120) } };
      } else {
        // The matcher is instant. The short walk through the clauses shows what is being read; no model is involved.
        for (let i = 0; i < total; i++) { show(i, 0); await new Promise((r) => setTimeout(r, Math.min(60, 700 / total))); if (ac.signal.aborted) return; }
        result = { findings: reviewAll(parsed.clauses, rules), ran: rules, engine: RULES_ENGINE };
      }
      if (ac.signal.aborted) return;
      setStatus({ state: "idle" });
      done(result);
    } catch (e) {
      if (ac.signal.aborted) return;
      setStatus({ state: "failed", errors: [`${e instanceof Error ? e.message.slice(0, 200) : "The review failed."} Your contract and playbook are unchanged.`], live: !!cfg });
    }
  };
  return { status, run, cancel, busy: status.state === "running" };
}

export function ReviewStatus({ r, onRetry, onRules }: { r: Reviewer; onRetry: () => void; onRules: () => void }) {
  const s = r.status;
  if (s.state === "idle") return null;
  if (s.state === "running") return (
    <div className="ticket rise mt-3 p-3 pl-4" style={{ ["--bar" as string]: "var(--primary)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm" role="status">{s.live ? `The model is answering: ${s.done} of ${s.total} clauses so far (${s.chars.toLocaleString("en-GB")} characters)` : `Rule matcher reading clause ${s.done + 1} of ${s.total}: ${s.at}`}</p>
        <Button variant="outline" onClick={r.cancel}>Cancel</Button>
      </div>
      <progress className="mt-2 h-1.5 w-full accent-[var(--primary)]" max={s.total} value={s.done} aria-label="Review progress" />
    </div>
  );
  return (
    <Note tone="amber" className="mt-3">
      <div role="alert"><p className="font-semibold">The review did not run</p><ul className="mt-1 list-disc pl-5">{s.errors.map((e) => <li key={e}>{e}</li>)}</ul></div>
      <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={onRetry}>Try again</Button>{s.live && <Button variant="outline" onClick={onRules}>Use the rule matcher instead</Button>}<Button variant="ghost" onClick={r.cancel}>Close message</Button></div>
    </Note>
  );
}
