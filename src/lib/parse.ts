import type { Clause } from "./types";

export const LIMITS = { chars: 40_000, clauses: 60 };

/** Split a contract into numbered clauses. A heading is a line like "9. Limitation of Liability". */
export function parseContract(text: string): { clauses: Clause[]; errors: string[] } {
  const errors: string[] = [];
  if (text.length > LIMITS.chars) errors.push(`The contract is over ${LIMITS.chars.toLocaleString("en-GB")} characters. Paste a shorter extract.`);
  const clauses: Clause[] = [];
  let cur: { no: string; title: string; body: string[] } | null = null;
  const flush = () => { if (cur) { const t = cur.body.join("\n").trim(); if (t) clauses.push({ id: `c${cur.no}`, no: cur.no, title: cur.title, text: t }); } };
  for (const line of text.split(/\r?\n/)) {
    const h = /^\s{0,3}(\d{1,2})[.)]\s+(\S.{0,119})$/.exec(line);
    if (h && !/[.;]$/.test(h[2].trim())) { flush(); cur = { no: h[1], title: h[2].trim(), body: [] }; } else if (cur) cur.body.push(line);
  }
  flush();
  const ids = new Set<string>();
  for (const c of clauses) { if (ids.has(c.id)) errors.push(`Clause number ${c.no} appears twice.`); ids.add(c.id); }
  if (!clauses.length) errors.push('No clauses found. Start each clause on its own line with a number and a short title, for example "9. Limitation of Liability".');
  if (clauses.length > LIMITS.clauses) errors.push(`This demo reviews up to ${LIMITS.clauses} clauses.`);
  return { clauses, errors };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** First whole-word, case-insensitive match of a phrase. Returns the span in the original text. */
export function findPhrase(text: string, phrase: string): { start: number; end: number } | null {
  const p = phrase.trim();
  if (!p) return null;
  const m = new RegExp(`(?<![A-Za-z0-9])${esc(p)}(?![A-Za-z0-9])`, "i").exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

export function countPhrase(text: string, phrase: string): number {
  const p = phrase.trim();
  if (!p) return 0;
  return (text.match(new RegExp(`(?<![A-Za-z0-9])${esc(p)}(?![A-Za-z0-9])`, "gi")) ?? []).length;
}

/** The sentence around a character index, as an exact slice of the source. */
export function sentenceAt(text: string, idx: number): { start: number; end: number } {
  const stop = (i: number) => (text[i] === "\n") || ((text[i] === "." || text[i] === ";") && (i + 1 >= text.length || /\s/.test(text[i + 1])));
  let s = idx; while (s > 0 && !stop(s - 1)) s--;
  while (s < text.length && /\s/.test(text[s])) s++;
  let e = idx; while (e < text.length && !stop(e)) e++;
  if (e < text.length && text[e] !== "\n") e++;
  return { start: s, end: Math.max(e, s) };
}

/** Find a model-supplied quote in the clause, ignoring only whitespace differences. Returns the exact source slice. */
export function locateQuote(text: string, quote: string): string | null {
  const toks = quote.trim().split(/\s+/).filter(Boolean);
  if (!toks.length || quote.length > 800) return null;
  const m = new RegExp(toks.map(esc).join("\\s+")).exec(text);
  return m ? m[0] : null;
}
