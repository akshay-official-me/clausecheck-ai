"use client";
import { useEffect, useState } from "react";
import { LimitedArea, LimitedInput } from "@/components/app/limited";
import { RiskBadge, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { IconTrash } from "@/components/kit/icons";
import { Button, Card, Chip, Confirm, Empty, Field, fieldCls, Note, PageHeader } from "@/components/kit/ui";
import { removeRule, restorePlaybook, saveRule } from "@/lib/actions";
import { allowed, MAX } from "@/lib/db";
import { activeRules } from "@/lib/derive";
import { parseContract } from "@/lib/parse";
import { cleanList, reviewAll } from "@/lib/review";
import type { RuleRow } from "@/lib/types";

const BLANK: RuleRow = { id: "new", topic: "", enabled: true, applies: "", high: "", medium: "", ok: "", standard: "", risk: "", fallback: "" };
const LISTS = [["applies", "Words that pick the clause", "One word or phrase per line. A rule needs a title hit or two body hits."], ["high", "Red-flag phrases", "Any one of these rates the clause high."], ["medium", "Watch phrases", "Any one of these rates it medium."], ["ok", "Protective phrases", "Found, and nothing worse: low. None found: medium."]] as const;
const PROSE = [["standard", "Your standard position"], ["risk", "Why it matters"], ["fallback", "Fallback wording you would propose"]] as const;
// A half-written rule survives a visit to another page: it is only dropped when saved or when the person says so.
let held: { by: string; rule: RuleRow; draft: RuleRow } | null = null;
export default function Playbook() {
  const { s } = useWorkspace();
  const act = useAct();
  const can = allowed(s, "playbook");
  const [editing, setEditing] = useState<RuleRow | null>(() => (held && held.by === s.me ? held.rule : null));
  const [removing, setRemoving] = useState<RuleRow | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [test, setTest] = useState("");
  const parsed = test.trim() ? parseContract(/^\s*\d+\./.test(test) ? test : `1. Test clause\n${test}`) : null;
  const rules = activeRules(s);
  return (
    <>
      <PageHeader title="Playbook" sub="The positions each contract is checked against. Saving a change asks every earlier review to run again before sign-off."
        actions={can ? <><Button disabled={!!editing} onClick={() => setEditing(BLANK)}>Add rule</Button><Button variant="outline" onClick={() => setRestoring(true)}>Restore sample</Button></> : undefined} />
      <RoleNote need="playbook" />
      {can && editing && <Card className="mb-4" bar="var(--primary)"><h2 className="mb-2 text-xl">{editing.id === "new" ? "Add a rule" : `Edit rule: ${editing.topic}`}</h2><RuleForm key={editing.id} by={s.me!} rule={editing} onClose={() => { held = null; setEditing(null); }} />{editing.id !== "new" && <Button variant="ghost" className="mt-2" onClick={() => setRemoving(editing)}><IconTrash />Remove this rule</Button>}</Card>}
      {s.rules.length === 0 ? <Empty title="No rules" body="Add a rule, or restore the sample playbook." /> : (
        <div className="ticket overflow-hidden"><table className="rules w-full text-sm">
          <caption className="sr-only">Playbook rules</caption>
          <thead><tr><th scope="col" className="kicker">Rule</th><th scope="col" className="kicker">Standard position</th><th scope="col" className="kicker whitespace-nowrap">Red · watch · safe</th><th scope="col" className="kicker">In use</th></tr></thead>
          <tbody>{s.rules.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="break-words md:w-56">{can ? <button type="button" disabled={!!editing} aria-label={`Edit ${r.topic}`} onClick={() => { setEditing(r); window.scrollTo({ top: 0 }); }} className="min-h-11 text-left font-semibold underline decoration-marker underline-offset-4 disabled:no-underline">{r.topic}</button> : <span className="font-semibold">{r.topic}</span>}</th>
              <td className="break-words">{r.standard}</td>
              <td className="whitespace-nowrap font-mono text-xs"><span aria-label={`${cleanList(r.high).length} red-flag, ${cleanList(r.medium).length} watch, ${cleanList(r.ok).length} protective phrases`} role="img">{cleanList(r.high).length} · {cleanList(r.medium).length} · {cleanList(r.ok).length}</span><span aria-hidden className="ml-2 text-muted-foreground md:hidden">red · watch · safe phrases</span></td>
              <td>{can ? <button type="button" role="switch" aria-checked={r.enabled} aria-label={`Use rule ${r.topic}`} onClick={() => act((x) => saveRule(x, { ...r, enabled: !r.enabled }), r.enabled ? "Rule turned off" : "Rule turned on", true)} className={`min-h-11 min-w-16 rounded-full border px-3 text-xs font-semibold ${r.enabled ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted"}`}>{r.enabled ? "On" : "Off"}</button> : <Chip tone={r.enabled ? "ok" : "plain"}>{r.enabled ? "On" : "Off"}</Chip>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <section aria-labelledby="test-h" className="mt-6">
        <h2 id="test-h" className="text-xl">Try a clause</h2>
        <p className="text-sm text-muted-foreground">Runs the rule matcher on the saved playbook. Nothing is stored.</p>
        <Field label="Clause to test" className="mt-2"><LimitedArea rows={4} limit={4000} value={test} onValue={setTest} className={fieldCls} /></Field>
        {parsed && (parsed.errors.length ? <Note tone="amber" className="mt-2">{parsed.errors.join(" ")}</Note> : (
          <ul className="mt-2 space-y-2" aria-live="polite">{reviewAll(parsed.clauses, rules).map((f) => <li key={f.clauseId}><Card><div data-r={f.rating}><RiskBadge r={f.rating} /> <span className="text-sm font-semibold">{rules.find((r) => r.id === f.ruleId)?.topic ?? "No rule"}</span>{f.quote && <p className="clause-text mt-1 break-words"><mark className="q">{f.quote}</mark></p>}<p className="mt-1 text-sm">{f.why}</p></div></Card></li>)}</ul>
        ))}
      </section>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.topic}?`} yes="Remove rule" onYes={() => { act((x) => removeRule(x, removing!.id), "Rule removed", true); held = null; setEditing(null); }}><p>Earlier reviews will need to run again.</p></Confirm>
      <Confirm open={restoring} onClose={() => setRestoring(false)} title="Restore the sample playbook?" yes="Restore sample" onYes={() => act((x) => restorePlaybook(x), "Sample playbook restored", true)}><p>Your rules and edits are replaced by the sample ones.</p></Confirm>
    </>
  );
}
/** Cancel asks first once something was typed; closing the browser tab warns too. */
function RuleForm({ rule, by, onClose }: { rule: RuleRow; by: string; onClose: () => void }) {
  const act = useAct();
  const [f, setF] = useState(() => (held && held.by === by && held.rule.id === rule.id ? held.draft : rule));
  const dirty = JSON.stringify(f) !== JSON.stringify(rule);
  useEffect(() => {
    held = { by, rule, draft: f };
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [by, rule, f, dirty]);
  const [leaving, setLeaving] = useState(false);
  const set = (p: Partial<RuleRow>) => setF((x) => ({ ...x, ...p }));
  return (
    <form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (act((x) => saveRule(x, f), "Rule saved", true)) onClose(); }}>
      <Field label="Topic"><LimitedInput value={f.topic} limit={MAX.topic} onValue={(topic) => set({ topic })} className={fieldCls} /></Field>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.enabled} onChange={(e) => set({ enabled: e.target.checked })} />Use this rule</label>
      <div className="grid gap-3 sm:grid-cols-2">{LISTS.map(([k, label, hint]) => <Field key={k} label={label} hint={hint}><LimitedArea rows={4} limit={MAX.phrases} value={f[k]} onValue={(v) => set({ [k]: v })} className={fieldCls} /></Field>)}</div>
      {PROSE.map(([k, label]) => <Field key={k} label={label}><LimitedArea rows={2} limit={MAX.prose} value={f[k]} onValue={(v) => set({ [k]: v })} className={fieldCls} /></Field>)}
      {leaving ? <div role="alert" className="flex flex-wrap items-center justify-end gap-2"><span className="text-sm">Drop what you typed?</span><Button variant="ghost" onClick={() => setLeaving(false)}>Keep editing</Button><Button variant="danger" onClick={onClose}>Drop it</Button></div>
        : <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => (dirty ? setLeaving(true) : onClose())}>Cancel</Button><Button type="submit">Save rule</Button></div>}
    </form>
  );
}
