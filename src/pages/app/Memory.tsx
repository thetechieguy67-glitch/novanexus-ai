import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { Brain, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

const KINDS = ["profile", "preference", "fact", "project"] as const;

export default function Memory() {
  const memories = useQuery(api.library.listMemories);
  const add = useMutation(api.library.addMemory);
  const remove = useMutation(api.library.deleteMemory);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]>("fact");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!text.trim()) {
      toast.error("Write a memory first.");
      return;
    }
    setBusy(true);
    try {
      await add({ text, kind });
      setText("");
      toast.success("Saved to long-term memory");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const grouped = KINDS.map((k) => ({
    kind: k,
    rows: (memories ?? []).filter((m) => (m.kind ?? "fact") === k),
  }));

  return (
    <AppShell>
      <PageHeader
        eyebrow="Memory"
        title="Long-term context"
        subtitle="Durable facts about you. These are injected into every chat, assistant and module prompt, so you never re-explain yourself. You can delete anything, any time."
        icon={Brain}
        actions={<Badge tone="live">{memories?.length ?? 0} memories</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[360px_1fr]">
        <Panel title="Add a memory">
          <div className="space-y-3">
            <Field label="What should NovaNexus remember?">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                placeholder="I'm a final-year CS student in Bengaluru. Prefer concise answers with code first."
                className={inputClass}
              />
            </Field>
            <Field label="Category">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as (typeof KINDS)[number])}
                className={inputClass}
              >
                {KINDS.map((k) => (
                  <option key={k} value={k} className="capitalize">
                    {k}
                  </option>
                ))}
              </select>
            </Field>
            <NeonButton onClick={() => void save()} loading={busy} className="w-full">
              <Plus className="size-4" /> Remember this
            </NeonButton>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Keep each memory short and factual — they are prepended to the system prompt, so
              bloated memories cost tokens on every message. Up to 40 are used per request.
            </p>
          </div>
        </Panel>

        <div className="space-y-4">
          {memories?.length === 0 && (
            <Empty
              icon={Brain}
              title="Nothing remembered yet"
              body="Add your name, role, stack, tone preferences or ongoing projects. Every module picks these up automatically."
            />
          )}

          {grouped
            .filter((g) => g.rows.length > 0)
            .map((g) => (
              <Panel key={g.kind} title={g.kind} hint={`${g.rows.length} items`}>
                <ul className="space-y-1.5">
                  {g.rows.map((m) => (
                    <li
                      key={m._id}
                      className="group flex items-start gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-2"
                    >
                      <Sparkles className="mt-0.5 size-3 shrink-0 text-indigo-300" />
                      <p className="min-w-0 flex-1 text-xs leading-relaxed text-foreground/90">
                        {m.text}
                      </p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        onClick={() => void remove({ id: m._id })}
                        className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                        aria-label="Delete memory"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
        </div>
      </div>
    </AppShell>
  );
}
