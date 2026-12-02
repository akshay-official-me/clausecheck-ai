"use client";
import { useRouter } from "next/navigation";
import { RiskGlyph } from "@/components/kit/icons";
import { Chip, Confirm, Note } from "@/components/kit/ui";
import { allowed, me, ROLE_LABEL, type Permission } from "@/lib/db";
import type { Status } from "@/lib/derive";
import { RATING_LABEL } from "@/lib/review";
import type { Rating } from "@/lib/types";
import { resetWorkspace } from "@/lib/use-db";
import { useWorkspace } from "./workspace";

export const RiskBadge = ({ r }: { r: Rating }) => <span className={`badge badge-${r}`}><RiskGlyph r={r} />{RATING_LABEL[r]}</span>;
const TONE = { "signed off": "ok", "ready to sign": "plain", "needs decisions": "amber", "needs re-run": "marker", archived: "plain" } as const;
export const StatusChip = ({ status }: { status: Status }) => <Chip tone={TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Chip>;
export const SampleChip = () => <Chip>Sample data</Chip>;

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Confirm open={open} onClose={onClose} title="Reset the demo workspace?" yes="Reset everything" onYes={() => { resetWorkspace(); router.replace("/signin/"); }}>
      <p>Every contract you added, your notes and proposed wording, decisions, sign-offs, playbook edits, team changes and settings in this browser are removed, and the sample workspace comes back. This cannot be undone.</p>
    </Confirm>
  );
}
const WHAT: Record<Permission, string> = { edit: "this workspace is read-only", decide: "decisions, ratings and sign-off are not available", playbook: "the playbook is read-only", admin: "only the admin can change this" };
export function RoleNote({ need }: { need: Permission }) {
  const { s } = useWorkspace();
  if (allowed(s, need)) return null;
  const role = me(s)?.role;
  return <Note className="no-print mb-4">You are signed in as <b>{role ? ROLE_LABEL[role] : "a guest"}</b>, so {WHAT[need]}. Sign out and pick another sample person to try it.</Note>;
}
