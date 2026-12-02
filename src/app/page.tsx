"use client";
import Link from "next/link";
import { Icon, RiskGlyph } from "@/components/kit/icons";
import { SiteShell } from "@/components/kit/site-shell";

const cta = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold";
const STEPS = [
  { t: "Paste the contract", d: "Numbered clauses are split and checked against your playbook. The matcher is rule-based; bring your own AI key if you want a model to read it." },
  { t: "Decide with the words in view", d: "Each rating quotes the sentence behind it. A quote that is not in the text is thrown away and the clause goes back to you." },
  { t: "Sign off", d: "Export, print and share open only after a reviewer confirms. Change anything and the sign-off is withdrawn." },
];
const FEATURES = [
  { icon: "contracts", t: "A searchable library", d: "Every review with its status. Search the contract words, filter, sort, archive in bulk." },
  { icon: "queue", t: "One decision queue", d: "Open clauses from all contracts, high risk first." },
  { icon: "playbook", t: "Your playbook", d: "Edit positions and phrases, then try a clause against them." },
  { icon: "sign", t: "Sign-off that expires", d: "It covers the exact text, decisions and rules that were on screen." },
  { icon: "chart", t: "Risk at a glance", d: "Charts counted from the contracts in your workspace." },
  { icon: "team", t: "Roles and a log", d: "Demo roles show who may decide and sign. Changes are listed." },
];

export default function Landing() {
  return (
    <SiteShell name="ClauseCheck AI" tagline="First-pass contract review with quoted evidence" repo="https://github.com/akshay-official-me/clausecheck-ai">
      <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="eyebrow">For teams that sign other people&apos;s paper</p>
          <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">Every risk rating shows <span className="mk">the exact words</span> behind it</h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">Check a contract against your own playbook, record a decision on each flagged clause, and sign off before anything leaves the building.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground hover:opacity-90`}>Open the demo workspace</Link>
            <a href="#how" className={`${cta} border border-border bg-card hover:bg-muted`}>How it works</a>
            <p className="w-full text-xs text-muted-foreground">Free, no card, no key needed. Your contracts stay in your browser. Not legal advice.</p>
          </div>
        </div>
        <figure className="ticket clause rise min-w-0 p-5 pl-6" data-r="high">
          <figcaption className="eyebrow">Illustration · fictional clause</figcaption>
          <p className="mt-2 flex flex-wrap items-center gap-2"><b className="font-display text-xl">9. Limitation of Liability</b><span className="badge badge-high"><RiskGlyph r="high" />High risk</span></p>
          <p className="clause-text mt-3">Each party shall act reasonably. <mark className="q">The Supplier&apos;s liability for loss of data is excluded in full.</mark> Nothing limits liability for fraud.</p>
          <p className="mt-3 text-sm"><b>Why:</b> an exclusion this wide leaves the customer carrying the loss.</p>
          <p className="fallback mt-3 text-sm"><span className="eyebrow block">Suggested fallback · draft for counsel</span>Cap data-loss liability at a stated multiple of annual fees instead of excluding it.</p>
        </figure>
      </div>
      <section id="how" aria-labelledby="how-h" className="scroll-mt-4 pt-12">
        <h2 id="how-h" className="text-3xl">How it works</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">{STEPS.map((x, i) => <li key={x.t} className="ticket p-4 pl-5"><p className="eyebrow">Step {i + 1}</p><h3 className="mt-1 text-xl">{x.t}</h3><p className="mt-1.5 text-sm text-muted-foreground">{x.d}</p></li>)}</ol>
      </section>
      <section aria-labelledby="in-h" className="pt-12">
        <h2 id="in-h" className="text-3xl">In the workspace</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">{FEATURES.map((x) => <li key={x.t} className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary"><Icon name={x.icon} /></span><div><h3 className="text-lg">{x.t}</h3><p className="text-sm text-muted-foreground">{x.d}</p></div></li>)}</ul>
      </section>
      <section aria-labelledby="honest-h" className="ticket mt-12 p-5 pl-6">
        <h2 id="honest-h" className="text-2xl">What this demo is not</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">It is not legal advice and does not replace a lawyer. There is no server, no real sign-in and no connection to your storage, signature or chat tools. The rule matcher is not an AI model and will miss wording it does not know. It reads pasted text and text files, not PDF or Word.</p>
        <Link href="/signin/" className={`${cta} mt-4 bg-primary text-primary-foreground`}>Try it with the sample contracts</Link>
      </section>
    </SiteShell>
  );
}
