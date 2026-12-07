"use client";
import { useEffect, useRef, useState } from "react";
import { LimitedInput } from "@/components/app/limited";
import { ResetDialog, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { Button, Card, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { saveSettings } from "@/lib/actions";
import { allowed, MAX, type Settings } from "@/lib/db";
import { download } from "@/lib/download";

export default function SettingsPage() {
  const { s } = useWorkspace();
  const act = useAct();
  const admin = allowed(s, "admin");
  const [form, setForm] = useState(s.settings);
  const [seen, setSeen] = useState(JSON.stringify(s.settings));
  const [resetting, setResetting] = useState(false);
  if (seen !== JSON.stringify(s.settings)) { setSeen(JSON.stringify(s.settings)); setForm(s.settings); }
  // Saved on leaving a box or the page (browser Back fires no blur), so typed text is not lost.
  const save = () => {
    const next = { ...form, workspace: form.workspace.trim() ? form.workspace : s.settings.workspace };
    if (admin && (next.workspace !== s.settings.workspace || next.party !== s.settings.party)) act((x) => saveSettings(x, next), "Settings saved", true);
  };
  const onLeave = useRef(save);
  useEffect(() => { onLeave.current = save; });
  useEffect(() => () => onLeave.current(), []);
  const set = (p: Partial<Settings>) => setForm((x) => ({ ...x, ...p }));
  return (
    <>
      <PageHeader title="Settings" />
      <RoleNote need="admin" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl">Workspace</h2>
          <form noValidate className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); act((x) => saveSettings(x, form), "Settings saved", true); }}>
            <Field label="Workspace name"><LimitedInput disabled={!admin} value={form.workspace} limit={MAX.workspace} onValue={(workspace) => set({ workspace })} onBlur={save} className={fieldCls} /></Field>
            <Field label="Your organization"><LimitedInput disabled={!admin} value={form.party} limit={MAX.workspace} onValue={(party) => set({ party })} onBlur={save} className={fieldCls} /></Field>
            <Button type="submit" disabled={!admin}>Save settings</Button>
          </form>
        </Card>
        <div className="space-y-4">
          <AIModePanel liveText="The contract and playbook are sent to the provider you pick. Every quote is checked against the text." />
          <Card><h2 className="text-xl">Appearance</h2><div className="mt-2 flex items-center gap-3"><ThemeToggle /><span className="text-sm text-muted-foreground">Switch between light and dark</span></div></Card>
          <Card><h2 className="text-xl">Your data</h2><p className="mt-1 text-sm text-muted-foreground">Everything stays in this browser. The backup holds contract text and notes, signed off or not.</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={() => download("clausecheck-backup.json", JSON.stringify(s, null, 2), "application/json")}>Download backup</Button><Button variant="danger" disabled={!admin} onClick={() => setResetting(true)}>Reset demo data</Button></div></Card>
        </div>
      </div>
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
    </>
  );
}
