import { Markdown } from "@/components/Markdown";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import { Network, NotebookPen, Pin, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

export default function Notes() {
  const notes = useQuery(api.library.listNotes);
  const saveNote = useMutation(api.library.saveNote);
  const deleteNote = useMutation(api.library.deleteNote);
  const ask = useAction(api.assist.ask);

  const [activeId, setActiveId] = useState<Id<"notes"> | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [pinned, setPinned] = useState(false);
  const [mindMap, setMindMap] = useState<string>("");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const active = notes?.find((n) => n._id === activeId);

  useEffect(() => {
    if (!active) return;
    setTitle(active.title);
    setBody(active.body);
    setTags(active.tags);
    setPinned(active.pinned);
    setMindMap(active.mindMap ?? "");
    setSummary("");
  }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  function startNew() {
    setActiveId(null);
    setTitle("");
    setBody("");
    setTags("");
    setPinned(false);
    setMindMap("");
    setSummary("");
    setError("");
  }

  async function persist(nextMindMap?: string) {
    setSaving(true);
    try {
      const id = await saveNote({
        id: activeId ?? undefined,
        title,
        body,
        tags,
        pinned,
        mindMap: nextMindMap ?? (mindMap || undefined),
      });
      setActiveId(id as Id<"notes">);
      toast.success("Note saved");
      return id;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save note");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function generateMindMap() {
    if (!body.trim()) {
      toast.error("Write some note content first.");
      return;
    }
    setBusy("map");
    setError("");
    try {
      const out = await ask({
        system:
          "Turn the note into a mind map as Markdown nested bullet lists: the central idea as a single " +
          "top bullet, then 3-6 branches, each with 2-4 concrete sub-points drawn only from the note. " +
          "No prose, no headings, no code fences. Keep each bullet under 12 words.",
        messages: [{ role: "user", content: body.slice(0, 20_000) }],
        maxTokens: 1200,
        temperature: 0.3,
      });
      setMindMap(out);
      if (activeId) await persist(out);
      toast.success("Mind map generated");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Mind map failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function summarize() {
    if (!body.trim()) {
      toast.error("Write some note content first.");
      return;
    }
    setBusy("summary");
    setError("");
    try {
      const out = await ask({
        system:
          "Summarise this note in Markdown: one-sentence gist, then 3-5 key points, then any open questions " +
          "or action items the note implies. Use only what the note says.",
        messages: [{ role: "user", content: body.slice(0, 24_000) }],
        maxTokens: 900,
        temperature: 0.3,
      });
      setSummary(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Summary failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Notes & knowledge"
        title="Notes with a mind map"
        subtitle="A real notes store with pinning, tags and autosaved edits. The mind map and summary are generated from the note's own text and saved to it, so they survive a reload."
        icon={NotebookPen}
        actions={<Badge tone="live">{notes?.length ?? 0} notes</Badge>}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <NeonButton onClick={startNew} className="w-full">
            <Plus className="size-3.5" /> New note
          </NeonButton>

          <Panel title="Your notes">
            <div className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
              {notes === undefined && <p className="text-xs text-muted-foreground">Loading…</p>}
              {notes?.length === 0 && (
                <p className="text-xs text-muted-foreground">Nothing here yet.</p>
              )}
              {notes?.map((n) => (
                <div
                  key={n._id}
                  className={
                    "group flex items-center gap-1.5 rounded-xl border px-2.5 py-2 " +
                    (activeId === n._id
                      ? "border-primary/40 bg-primary/8"
                      : "border-border/70 bg-secondary/30")
                  }
                >
                  <button
                    onClick={() => setActiveId(n._id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-center gap-1.5">
                      {n.pinned && <Pin className="size-3 shrink-0 text-primary" />}
                      <span className="truncate text-xs font-medium">{n.title}</span>
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {new Date(n.updatedAt).toLocaleString()}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void deleteNote({ id: n._id });
                      if (activeId === n._id) startNew();
                    }}
                    className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                    aria-label="Delete note"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title={activeId ? "Edit note" : "New note"}
            actions={
              <>
                <button
                  onClick={() => setPinned((p) => !p)}
                  className={
                    "rounded-lg border px-2 py-1 text-[10px] transition-colors " +
                    (pinned ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground")
                  }
                >
                  <Pin className="mr-1 inline size-3" /> {pinned ? "pinned" : "pin"}
                </button>
                <NeonButton variant="ghost" onClick={() => void persist()} loading={saving}>
                  <Save className="size-3.5" /> Save
                </NeonButton>
              </>
            }
          >
            <div className="space-y-2.5">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title"
                className={inputClass + " text-[0.95rem] font-medium"}
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={16}
                placeholder="Write in Markdown. Ctrl/Cmd+S saves."
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
                    e.preventDefault();
                    void persist();
                  }
                }}
                className={inputClass + " font-mono text-[12px] leading-relaxed"}
              />
              <Field label="Tags" hint="comma separated">
                <input value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} />
              </Field>
              {error && <ErrorNote message={error} />}
              <div className="flex flex-wrap gap-2">
                <NeonButton variant="ghost" onClick={() => void generateMindMap()} loading={busy === "map"}>
                  <Network className="size-3.5" /> Mind map
                </NeonButton>
                <NeonButton variant="ghost" onClick={() => void summarize()} loading={busy === "summary"}>
                  <Sparkles className="size-3.5" /> Summarise
                </NeonButton>
                <span className="ml-auto self-center text-[10px] text-muted-foreground">
                  {body.length.toLocaleString()} chars
                </span>
              </div>
            </div>
          </Panel>

          {summary && (
            <Panel title="Summary">
              <Markdown content={summary} />
            </Panel>
          )}

          {mindMap && (
            <Panel title="Mind map" hint="saved with this note">
              <div className="rounded-xl border border-border/70 bg-secondary/30 p-3">
                <Markdown content={mindMap} />
              </div>
            </Panel>
          )}

          {!activeId && notes?.length === 0 && (
            <Empty
              icon={NotebookPen}
              title="Start your knowledge base"
              body="Write a note, then generate a mind map or summary from it. Everything is stored in your account and searchable from ⌘K."
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}
