"use client";
import { cleanList } from "@/lib/review";
import type { Rule } from "@/lib/types";

export type ERule = Omit<Rule, "applies" | "high" | "medium" | "ok"> & { applies: string; high: string; medium: string; ok: string };
export const toE = (r: Rule): ERule => ({ ...r, applies: r.applies.join("\n"), high: r.high.join("\n"), medium: r.medium.join("\n"), ok: r.ok.join("\n") });
export const toRule = (e: ERule): Rule => ({ ...e, topic: e.topic.trim().slice(0, 80), applies: cleanList(e.applies), high: cleanList(e.high), medium: cleanList(e.medium), ok: cleanList(e.ok), standard: e.standard.slice(0, 400), risk: e.risk.slice(0, 300), fallback: e.fallback.slice(0, 1200) });

const FIELDS: { k: "applies" | "high" | "medium" | "ok"; label: string; hint: string }[] = [
  { k: "applies", label: "Clause covered when it contains", hint: "One word or phrase per line. A heading match counts most." },
  { k: "high", label: "High risk phrases", hint: "Any one of these rates the clause high." },
  { k: "medium", label: "Watch phrases", hint: "Rates medium when no high phrase is present." },
  { k: "ok", label: "Protective phrases", hint: "Rates low. If none of these are present, the clause is medium." },
];

export function PlaybookPanel({ rules, onChange, onReset }: { rules: ERule[]; onChange: (r: ERule[]) => void; onReset: () => void }) {
  const set = (id: string, patch: Partial<ERule>) => onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <section aria-labelledby="pb-h" className="no-print rounded-[8px] border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pb-h" className="font-display text-2xl">Your playbook</h2>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">The rules the demo checker applies, in plain words. Edit a phrase, switch a rule off, or change the fallback wording, then run the review again.</p>
        </div>
        <button onClick={onReset} className="min-h-11 rounded-[6px] border border-border px-4 text-sm font-medium hover:bg-muted">Restore sample playbook</button>
      </div>
      <div className="mt-4 divide-y divide-border rounded-[6px] border border-border">
        {rules.map((r) => (
          <details key={r.id} className="group">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm font-medium hover:bg-muted">
              <span>{r.topic || "Untitled rule"}</span>
              <span className="text-xs font-normal text-muted-foreground">{r.enabled ? "On" : "Off"}</span>
            </summary>
            <div className="space-y-3 border-t border-border p-3">
              <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={r.enabled} onChange={(e) => set(r.id, { enabled: e.target.checked })} />Rule is on</label>
              <div>
                <label htmlFor={`pt-${r.id}`} className="eyebrow block">Topic</label>
                <input id={`pt-${r.id}`} maxLength={80} value={r.topic} onChange={(e) => set(r.id, { topic: e.target.value })} className="mt-1 min-h-11 w-full rounded-[6px] border border-border bg-background px-3 text-sm" />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                {FIELDS.map((f) => (
                  <div key={f.k}>
                    <label htmlFor={`p${f.k}-${r.id}`} className="eyebrow block">{f.label}</label>
                    <textarea id={`p${f.k}-${r.id}`} rows={3} value={r[f.k]} onChange={(e) => set(r.id, { [f.k]: e.target.value })} className="mt-1 w-full rounded-[6px] border border-border bg-background px-3 py-2 font-mono text-xs" />
                    <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>
                  </div>
                ))}
              </div>
              <div>
                <label htmlFor={`ps-${r.id}`} className="eyebrow block">Preferred position</label>
                <textarea id={`ps-${r.id}`} rows={2} maxLength={400} value={r.standard} onChange={(e) => set(r.id, { standard: e.target.value })} className="mt-1 w-full rounded-[6px] border border-border bg-background px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor={`pf-${r.id}`} className="eyebrow block">Suggested fallback wording</label>
                <textarea id={`pf-${r.id}`} rows={4} maxLength={1200} value={r.fallback} onChange={(e) => set(r.id, { fallback: e.target.value })} className="mt-1 w-full rounded-[6px] border border-border bg-background px-3 py-2 text-sm" />
              </div>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
