"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LimitedInput } from "@/components/app/limited";
import { LongText } from "@/components/app/long-text";
import { RoleNote } from "@/components/app/parts";
import { ReviewStatus, useReview } from "@/components/app/use-review";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { IconPlay, IconUpload } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Field, fieldCls, Note, PageHeader } from "@/components/kit/ui";
import { addContract, contractHref, saveCompose } from "@/lib/actions";
import { allowed, emptyCompose, KINDS, MAX, type Compose } from "@/lib/db";
import { today } from "@/lib/dates";
import { parseContract } from "@/lib/parse";
import { SAMPLE_CONTRACT, SAMPLE_TITLE } from "@/lib/sample";
import { latest } from "@/lib/use-db";

const SAMPLE: Compose = { title: SAMPLE_TITLE.slice(0, MAX.title), counterparty: "Cloudvane Systems Ltd", kind: "Subscription", date: "2026-12-01", text: SAMPLE_CONTRACT };
const n = (x: number) => x.toLocaleString("en-GB");
export default function NewReview() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const reviewer = useReview();
  const file = useRef<HTMLInputElement>(null);
  // Text waiting to replace what is in the boxes, until the person agrees.
  const [pending, setPending] = useState<{ next: Compose; word: string } | null>(null);
  const c = s.compose;
  const locked = !allowed(s, "edit") || reviewer.busy;
  const set = (p: Partial<Compose>) => update((x) => saveCompose(x, p).s);
  const replace = (next: Compose, word: string) => {
    const now = latest().compose;
    const typed = (["text", "title", "counterparty"] as const).some((k) => now[k].trim() && now[k] !== next[k] && now[k] !== SAMPLE[k]);
    if (typed) setPending({ next, word }); else act((x) => saveCompose(x, next));
  };
  const review = (useRules = false) => {
    const snap = latest().compose;
    const date = snap.date || today();
    if (!snap.title.trim()) return toast("Give the contract a title first.", { bad: true });
    reviewer.run(snap.text, (r) => {
      let id: string | undefined;
      const ok = act((x) => { const out = addContract(x, { ...snap, date, isSample: snap.text === SAMPLE_CONTRACT }, r); id = out.id; return out; }, "Review ready");
      if (ok && id) router.push(contractHref(id));
    }, useRules);
  };
  const notes = c.text.trim() ? parseContract(c.text) : null;
  return (
    <>
      <PageHeader title="New review" sub="Paste a contract with numbered clauses. What you type here is saved as you go." />
      <RoleNote need="edit" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card>
          <Field label="Contract title"><LimitedInput disabled={locked} value={c.title} limit={MAX.title} onValue={(title) => set({ title })} placeholder="Software subscription: vendor name" className={fieldCls} /></Field>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Field label="Other party"><LimitedInput disabled={locked} value={c.counterparty} limit={MAX.counterparty} onValue={(counterparty) => set({ counterparty })} className={fieldCls} /></Field>
            <Field label="Type"><select disabled={locked} value={c.kind} onChange={(e) => set({ kind: e.target.value })} className={fieldCls}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
            <Field label="Date received" hint="Blank means today."><input disabled={locked} type="date" value={c.date} onChange={(e) => set({ date: e.target.value })} className={fieldCls} /></Field>
          </div>
          <Field label="Contract text" className="mt-3" hint={`Start each clause on its own line, like "9. Limitation of Liability". ${n(c.text.length)} of ${n(MAX.chars)} characters. It stays in this browser unless you use your own AI key.`}>
            <LongText printId="print-compose" disabled={locked} value={c.text} limit={MAX.chars} onValue={(text) => set({ text })} rows={14} spellCheck={false}
              placeholder={"1. Term and Renewal\nThis Agreement renews automatically unless…\n\n2. Fees and Payment\nFees are payable…"} className={`${fieldCls} font-mono text-[12.5px] leading-relaxed`} /></Field>
          {notes && <p className="mt-2 text-xs text-muted-foreground" role="status">{notes.clauses.length} numbered clause{notes.clauses.length === 1 ? "" : "s"} found.</p>}
          {notes?.notes.map((t) => <Note key={t} tone="amber" className="mt-2">{t}</Note>)}
          <ReviewStatus r={reviewer} onRetry={() => review()} onRules={() => review(true)} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={() => review()} disabled={locked || !c.text.trim()}>Review against playbook</Button>
            <Button variant="marker" disabled={locked} onClick={() => replace(SAMPLE, "Use the sample")}><IconPlay />Fill in the sample</Button>
            <Button variant="outline" disabled={locked} onClick={() => file.current?.click()}><IconUpload />Upload .txt</Button>
            <input ref={file} type="file" accept=".txt,.md,text/plain" className="sr-only" tabIndex={-1} aria-label="Upload a contract text file"
              onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = "";
                if (!f) return;
                if (f.size > 500_000) return toast("That file is too large. Use a text file under 500 KB.", { bad: true });
                const text = await f.text();
                if (text.length > MAX.chars) return toast(`That file has ${n(text.length)} characters and the limit is ${n(MAX.chars)}. Nothing was loaded.`, { bad: true });
                const now = latest().compose;
                replace({ ...now, title: now.title || f.name.replace(/\.\w+$/, "").slice(0, MAX.title), text }, "Use the file");
              }} />
            <Button variant="ghost" disabled={locked || !(c.text || c.title)} onClick={() => setPending({ next: emptyCompose(), word: "Clear it" })}>Clear</Button>
          </div>
        </Card>
        <div className="space-y-3">
          <AIModePanel demoText="Demo mode uses a rule-based matcher that looks for your playbook's phrases. It is not an AI model. No key, no cost." liveText="The contract and playbook are sent to the provider you pick, and the answer streams back. Every quote is checked against the text; one that is not there is discarded." />
          <Note>Not legal advice. This is a first pass for a person to check.</Note>
        </div>
      </div>
      <Confirm open={!!pending} onClose={() => setPending(null)} title="Replace what you typed?" yes={pending?.word ?? "Replace"} onYes={() => act((x) => saveCompose(x, pending!.next), "Replaced")}>
        <p>The text now in the boxes is replaced and cannot be brought back.</p>
      </Confirm>
    </>
  );
}
