"use client";
import Link from "next/link";
import { useState } from "react";
import { IconGithub, Logo, RiskGlyph } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { parseContract } from "@/lib/parse";
import { RATING_LABEL, reviewAll } from "@/lib/review";
import { SAMPLE_CONTRACT, SAMPLE_PLAYBOOK } from "@/lib/sample";

// The sheet on this page is the sample agreement run through the real rule matcher, not a drawing of it.
const CLAUSES = parseContract(SAMPLE_CONTRACT).clauses;
const FINDINGS = reviewAll(CLAUSES, SAMPLE_PLAYBOOK);
const SHEET = FINDINGS.filter((f) => f.rating === "high" && f.quote).slice(0, 3).map((f) => ({
  clause: CLAUSES.find((c) => c.id === f.clauseId)!, f, rule: SAMPLE_PLAYBOOK.find((r) => r.id === f.ruleId)!,
}));
type Choice = "accept" | "negotiate" | "escalate";
const CHOICES: [Choice, string][] = [["accept", "Accept"], ["negotiate", "Negotiate"], ["escalate", "Escalate"]];
const RESULT: Record<Choice, string> = { accept: "Left as written. A high-risk acceptance needs a reviewer note on the desk.", negotiate: "Redlined with your playbook fallback, as a draft for counsel.", escalate: "Held for counsel. The wording stays untouched until they answer." };
const SCHEDULE = [
  ["Playbook", "Your positions and trigger phrases. Edit them and try a clause against them before relying on them."],
  ["Evidence", "Each rating quotes the sentence behind it. A quote that is not in the text is thrown away and the clause comes back to you."],
  ["Decision queue", "Open clauses from every contract, high risk first."],
  ["Sign-off", "Export, print and share open only after a reviewer confirms. Change anything and the sign-off is withdrawn."],
  ["Record", "Demo roles show who may decide and sign, and changes are logged."],
];
const open = "inline-flex min-h-11 items-center justify-center bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90";

export default function Landing() {
  const [done, setDone] = useState<Record<string, Choice>>(() => ({ [SHEET[0].clause.id]: "negotiate" }));
  const left = SHEET.filter((x) => !done[x.clause.id]).length;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="border-b-2 border-foreground/80">
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-3 py-1.5 sm:gap-3 sm:px-4">
          <span className="flex min-w-0 flex-1 items-center gap-2"><Logo /><span className="whitespace-nowrap font-display text-lg">ClauseCheck</span></span>
          <a href="https://github.com/akshay-official-me/clausecheck-ai" target="_blank" rel="noopener noreferrer" className="hidden min-h-11 items-center justify-center rounded-md px-2 text-sm sm:inline-flex"><IconGithub width={18} height={18} /><span className="ml-2">Source</span><span className="sr-only"> on GitHub (opens in a new tab)</span></a>
          <ThemeToggle />
          <Link href="/signin/" className={open}>Open the desk</Link>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-4 sm:py-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h1 className="text-2xl sm:text-3xl">Redline their paper before you sign it</h1>
          <p className="max-w-md text-sm text-muted-foreground">Your playbook marks the risky sentences. You decide each one in the margin. Try it on the agreement below.</p>
        </div>
        <article aria-label="Sample agreement with review marks" className="paper">
          <p className="flex flex-wrap justify-between gap-2 px-4 py-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground sm:px-7"><span>Master Subscription Agreement · Cloudvane and Northfield Dental (both fictional)</span><span aria-live="polite">{left ? `${left} of ${SHEET.length} marks open` : "All marks decided"}</span></p>
          {SHEET.map(({ clause, f, rule }) => {
            const d = done[clause.id], at = clause.text.indexOf(f.quote);
            return (
              <section key={clause.id} className="line" aria-labelledby={`l-${clause.id}`}>
                <div>
                  <h2 id={`l-${clause.id}`} className="text-lg">{clause.no}. {clause.title}</h2>
                  <p className="clause-text mt-1" data-r={f.rating}>
                    {clause.text.slice(0, at)}
                    {d === "negotiate" ? <><del className="red">{f.quote}</del> <ins className="add">{rule.fallback}</ins></> : d === "accept" ? f.quote : <mark className="q">{f.quote}</mark>}
                    {clause.text.slice(at + f.quote.length)}
                  </p>
                </div>
                <div className="margin-col">
                  <p className="flex flex-wrap items-center gap-2"><span className={`badge badge-${f.rating}`}><RiskGlyph r={f.rating} />{RATING_LABEL[f.rating]}</span><span className="text-xs text-muted-foreground">{rule.topic}</span></p>
                  <p className="mt-2 text-sm">{d ? RESULT[d] : f.why}</p>
                  <div role="group" aria-label={`Decision for clause ${clause.no}`} className="mt-2 grid grid-cols-3 gap-1.5">
                    {CHOICES.map(([k, label]) => <button key={k} type="button" aria-pressed={d === k} onClick={() => setDone((x) => { const n = { ...x }; if (n[clause.id] === k) delete n[clause.id]; else n[clause.id] = k; return n; })}
                      className={`min-h-11 min-w-0 border px-1 text-[13px] font-semibold ${d === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>{label}</button>)}
                  </div>
                </div>
              </section>
            );
          })}
          <div className="line">
            <div>
              <p className="clause-text">Signed for Northfield Dental Group</p>
              <p className="mt-6 border-t border-foreground/60 pt-1 text-xs text-muted-foreground">{left ? `Sign-off stays closed while ${left} ${left === 1 ? "mark is" : "marks are"} open.` : "Ready for a reviewer to sign. The real sign-off happens on the desk."}</p>
            </div>
            <div className="margin-col flex flex-col justify-center gap-2">
              <p className="text-sm">The desk holds the full {CLAUSES.length}-clause agreement and your own contracts.</p>
              <Link href="/signin/" className={open}>Review the whole agreement</Link>
            </div>
          </div>
        </article>
        <section aria-labelledby="sched-h" className="mt-12 max-w-4xl">
          <h2 id="sched-h" className="text-2xl">Schedule 1: what the desk does</h2>
          <dl className="schedule mt-2">{SCHEDULE.map(([t, d]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="text-sm text-muted-foreground">{d}</dd></div>)}</dl>
          <h2 className="mt-10 text-2xl">Schedule 2: exclusions</h2>
          <p className="mt-2 border-t border-border pt-3 text-sm text-muted-foreground">This demo is not legal advice and does not replace a lawyer. There is no server, no real sign-in and no connection to your storage, signature or chat tools. Your contracts stay in your browser. The rule matcher is not an AI model and will miss wording it does not know; you can bring your own AI key if you want a model to read the text. It reads pasted text and text files, not PDF or Word.</p>
        </section>
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">
        Demo project by Akshay Kumar, AI engineer, available for freelance agentic-AI work. <a className="inline-flex min-h-11 items-center underline" href="https://github.com/akshay-official-me/clausecheck-ai" target="_blank" rel="noopener noreferrer">Open source (MIT)</a>. All sample data is fictional and synthetic.
      </footer>
    </>
  );
}
