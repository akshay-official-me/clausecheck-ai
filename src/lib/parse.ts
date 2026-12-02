import type { Clause } from "./types";

export const LIMITS = { chars: 40_000, clauses: 60 };

export type Parsed = { clauses: Clause[]; errors: string[]; /** Parts of the text that will not be reviewed as a clause. */ notes: string[] };

/** Split a contract into numbered clauses. A heading is a line like "9. Limitation of Liability". */
export function parseContract(text: string): Parsed {
  const errors: string[] = [], notes: string[] = [];
  if (text.length > LIMITS.chars) errors.push(`The contract is over ${LIMITS.chars.toLocaleString("en-GB")} characters. Paste a shorter extract.`);
  const clauses: Clause[] = [];
  const before: string[] = [];
  let cur: { no: string; title: string; body: string[] } | null = null;
  // A heading with nothing under it is kept as a clause of its own wording, so no line silently disappears.
  const flush = () => { if (cur) clauses.push({ id: `c${cur.no}`, no: cur.no, title: cur.title, text: cur.body.join("\n").trim() || cur.title }); };
  for (const line of text.split(/\r?\n/)) {
    const h = /^\s{0,3}(\d{1,2})[.)]\s+(\S.{0,119})$/.exec(line);
    if (h && !/[.;]$/.test(h[2].trim())) { flush(); cur = { no: h[1], title: h[2].trim(), body: [] }; } else if (cur) cur.body.push(line); else before.push(line);
  }
  flush();
  const lead = before.join("\n").trim();
  if (lead && clauses.length) notes.push(`${lead.length.toLocaleString("en-GB")} characters before clause ${clauses[0].no} are not reviewed: “${lead.slice(0, 80)}${lead.length > 80 ? "…" : ""}”. Number them as a clause if they matter.`);
  const ids = new Set<string>();
  for (const c of clauses) { if (ids.has(c.id)) errors.push(`Clause number ${c.no} appears twice.`); ids.add(c.id); }
  if (!clauses.length) errors.push('No clauses found. Start each clause on its own line with a number and a short title, for example "9. Limitation of Liability".');
  if (clauses.length > LIMITS.clauses) errors.push(`This demo reviews up to ${LIMITS.clauses} clauses.`);
  return { clauses, errors, notes };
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

export const MIN_QUOTE = { words: 3, chars: 15 };

/**
 * Find a model-supplied quote in the clause, ignoring only whitespace differences. Returns the exact source slice.
 * A word or two proves nothing, so a quote must be at least a short phrase unless it is the whole clause.
 */
export function locateQuote(text: string, quote: string): string | null {
  const q = quote.trim();
  const toks = q.split(/\s+/).filter(Boolean);
  if (!toks.length || q.length > 800) return null;
  const short = toks.length < MIN_QUOTE.words || q.length < MIN_QUOTE.chars;
  if (short && toks.join(" ") !== text.trim().split(/\s+/).join(" ")) return null;
  const m = new RegExp(`(?<![A-Za-z0-9])${toks.map(esc).join("\\s+")}(?![A-Za-z0-9])`).exec(text);
  return m ? m[0] : null;
}
