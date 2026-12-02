// Read-only share links. The summary travels inside the link itself: no server, no contract text, no quotes, no notes, no email addresses.
import { isDay, optTime, RATINGS } from "./db";
import { clausesOf, reviewOf } from "./derive";
import { effective } from "./review";
import type { Contract, Disposition, Rating } from "./types";

export type SharedRow = [no: string, title: string, rating: Rating, decision: Disposition];
export type Shared = { v: 1; title: string; counterparty: string; date: string; by: string; at: string; method: string; sample: boolean; rows: SharedRow[] };
const MAX_LINK = 24_000;
const DECISIONS = ["pending", "accept", "negotiate", "escalate"];

export function summaryOf(c: Contract): Shared {
  return {
    v: 1, title: c.title, counterparty: c.counterparty, date: c.date, by: c.signoff?.by ?? "", at: c.signoff?.at ?? "", method: c.engine.label, sample: c.isSample,
    rows: clausesOf(c).map((x): SharedRow => [x.no, x.title, effective(c.findings[x.id], c.reviews[x.id]), reviewOf(c, x.id).disposition]),
  };
}
const toB64 = (s: string) => { let b = ""; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
/** Returns null when the summary is too large to fit in a link. */
export const encodeShare = (x: Shared): string | null => { const out = toB64(JSON.stringify(x)); return out.length <= MAX_LINK ? out : null; };
const str = (v: unknown, n: number): v is string => typeof v === "string" && v.length <= n;
/** The link is untrusted input: anything unexpected returns null. */
export function decodeShare(raw: string): Shared | null {
  if (!raw || raw.length > MAX_LINK) return null;
  try {
    const j = JSON.parse(fromB64(raw)) as Shared;
    const ok = j?.v === 1 && str(j.title, 120) && str(j.counterparty, 80) && isDay(j.date) && str(j.by, 80) && !!optTime(j.at) && str(j.method, 120) && typeof j.sample === "boolean" &&
      Array.isArray(j.rows) && j.rows.length <= 60 && j.rows.every((r) => Array.isArray(r) && r.length === 4 && str(r[0], 3) && str(r[1], 120) && RATINGS.includes(r[2]) && DECISIONS.includes(r[3]));
    return ok ? j : null;
  } catch { return null; }
}
