"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { RoleNote, SampleChip, StatusChip } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Icon, IconDownload } from "@/components/kit/icons";
import { Button, Card, Confirm, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { contractHref, deleteContract, setArchived, toggleStar } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { openClauses, ratingCounts, statusOf, type Status } from "@/lib/derive";
import { download } from "@/lib/download";
import { csvCell } from "@/lib/exporter";
import type { Contract } from "@/lib/types";

const STATUSES: Status[] = ["needs decisions", "needs re-run", "ready to sign", "signed off", "archived"];
const SORTS = { newest: "Newest first", oldest: "Oldest first", open: "Most to decide", high: "Most high risk", title: "Title A to Z" };
export default function Contracts() {
  const { s } = useWorkspace();
  const act = useAct();
  const initial = useSearchParams().get("status") ?? "";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>(STATUSES.includes(initial as Status) ? initial : "live");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const [picked, setPicked] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const all = s.order.map((id) => s.contracts[id]);
  const words = q.trim().toLowerCase();
  const list = all.filter((c) => {
    const st = statusOf(s, c);
    return (status === "all" || (status === "live" ? !c.archived : status === "starred" ? c.starred : st === status)) && (!kind || c.kind === kind) &&
      (!words || `${c.title} ${c.counterparty} ${c.textEdit ?? c.text}`.toLowerCase().includes(words));
  }).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "open" ? openClauses(b).length - openClauses(a).length : sort === "high" ? ratingCounts(b).high - ratingCounts(a).high : (sort === "oldest" ? 1 : -1) * a.date.localeCompare(b.date));
  // Only rows that are on screen can be acted on, so a filter never hides part of a bulk action.
  const chosen = picked.filter((id) => list.some((c) => c.id === id));
  const bulk = (archived: boolean) => { if (act((x) => setArchived(x, chosen, archived), archived ? "Archived" : "Restored. Fresh sign-off needed.", true)) setPicked([]); };
  const csv = () => download("contracts.csv", [["Title", "Other party", "Type", "Date", "Status", "High", "Medium", "To decide"], ...list.map((c: Contract) => { const n = ratingCounts(c); return [c.title, c.counterparty, c.kind, c.date, statusOf(s, c), String(n.high), String(n.medium), String(openClauses(c).length)]; })].map((r) => r.map(csvCell).join(",")).join("\r\n"), "text/csv");
  const reset = () => { setQ(""); setStatus("live"); setKind(""); };
  return (
    <>
      <PageHeader title="Contracts" sub="Every review in this browser." actions={<Button variant="outline" onClick={csv} disabled={!list.length}><IconDownload />List CSV</Button>} />
      <RoleNote need="edit" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, party or contract words" className={fieldCls} /></Field>
        <Field label="Show"><select value={status} onChange={(e) => setStatus(e.target.value)} className={fieldCls}><option value="live">Not archived</option><option value="all">Everything</option><option value="starred">Starred</option>{STATUSES.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></Field>
        <Field label="Type"><select value={kind} onChange={(e) => setKind(e.target.value)} className={fieldCls}><option value="">All types</option>{[...new Set(all.map((c) => c.kind))].map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Sort"><select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className={fieldCls}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{list.length} of {all.length} contracts{chosen.length ? ` · ${chosen.length} selected` : ""}</p>
      {allowed(s, "edit") && list.length > 0 && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={chosen.length === list.length} onChange={(e) => setPicked(e.target.checked ? list.map((c) => c.id) : [])} />Select all shown</label>
          {chosen.length > 0 && <><Button variant="outline" onClick={() => bulk(true)}>Archive</Button><Button variant="outline" onClick={() => bulk(false)}>Restore</Button>{allowed(s, "admin") && <Button variant="danger" onClick={() => setDeleting(true)}>Delete</Button>}</>}
        </div>
      )}
      {list.length === 0 ? <div className="mt-3"><Empty title={all.length ? "No contracts match" : "No contracts yet"} body={all.length ? "Try other words or filters." : "Paste a contract to start."} action={all.length ? <Button variant="outline" onClick={reset}>Clear filters</Button> : <Link href="/app/new/" className={linkCls}>Start a review</Link>} /></div> : (
        <ul className="mt-2 space-y-2">{list.map((c) => { const n = ratingCounts(c), open = openClauses(c).length; return (
          <li key={c.id}><Card className="flex flex-wrap items-center gap-x-3 gap-y-1" bar={n.high ? "var(--risk-high)" : n.medium ? "var(--risk-medium)" : "var(--risk-low)"}>
            {allowed(s, "edit") && <label className="flex h-11 w-11 shrink-0 items-center justify-center"><input type="checkbox" className="h-5 w-5" checked={picked.includes(c.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))} /><span className="sr-only">Select {c.title}</span></label>}
            <div className="min-w-0 flex-1 basis-52"><Link href={contractHref(c.id)} className="flex min-h-11 items-center break-words font-semibold hover:underline">{c.title}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={statusOf(s, c)} />{c.counterparty || "Party not stated"} · {c.kind} · {formatDate(c.date)}{c.isSample && Object.values(s.contracts).some((x) => !x.isSample) && <SampleChip />}</p></div>
            <p className="font-mono text-xs">{n.high} high · {n.medium} medium · {open} to decide</p>
            {allowed(s, "edit") && <button type="button" aria-pressed={c.starred} aria-label={`Star ${c.title}`} onClick={() => act((x) => toggleStar(x, c.id))} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted"><Icon name="star" filled={c.starred} /></button>}
          </Card></li>); })}</ul>
      )}
      <Confirm open={deleting} onClose={() => setDeleting(false)} title={`Delete ${chosen.length} contract${chosen.length === 1 ? "" : "s"}?`} yes="Delete" onYes={() => {
        const ids = chosen;
        act((x) => { let cur = x; for (const id of ids) { const r = deleteContract(cur, id); if (r.error) return { s: x, error: r.error }; cur = r.s; } return { s: cur }; }, "Deleted", true);
        setPicked([]);
      }}><p>Their text, decisions, notes and wording go with them. You can undo straight afterwards, without any sign-off.</p></Confirm>
    </>
  );
}
