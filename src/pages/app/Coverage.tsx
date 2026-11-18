import { cn } from "@/lib/utils";
import { CheckCircle2, CircleDashed, ListChecks, MinusCircle, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { AppShell } from "./AppShell";
import { Badge, inputClass, PageHeader, Panel } from "./kit";

type Status = "live" | "partial" | "pending";

interface Feature {
  n: number;
  name: string;
  status: Status;
  note: string;
  to?: string;
}

const CATEGORIES: { title: string; features: Feature[] }[] = [
  {
    title: "1 · AI Intelligence",
    features: [
      { n: 1, name: "Nexus Super Reasoning", status: "partial", note: "Reasoning models and a reasoning prompt profile, not a separate inference engine.", to: "/workspace" },
      { n: 2, name: "Autonomous AI Agents", status: "partial", note: "Plans run end-to-end but require your approval first and stop after 6 steps. Unbounded autonomy is not built.", to: "/app/agents" },
      { n: 3, name: "Multi-Agent Collaboration", status: "live", note: "Sequential swarm where each agent receives all prior output; a PM merges the deliverable.", to: "/app/agents" },
      { n: 4, name: "Deep Research 2.0", status: "live", note: "Planner → Wikipedia search → summaries → cited report. 2/4/6 queries by depth.", to: "/app/research" },
      { n: 5, name: "Smart Model Router", status: "partial", note: "Deterministic keyword router suggests a model in Compare; chat does not auto-switch yet.", to: "/app/compare" },
      { n: 6, name: "AI Response Verification", status: "live", note: "Extracts claims, retrieves Wikipedia extracts, judges only against that source, links it.", to: "/workspace" },
      { n: 7, name: "Context Intelligence", status: "live", note: "Memory + instructions + capability instructions assembled per call; chat history window is 16 messages.", to: "/workspace" },
      { n: 8, name: "Adaptive Memory", status: "partial", note: "Manual memory CRUD, injection and mute. Nothing is auto-extracted from conversations.", to: "/app/memory" },
      { n: 9, name: "Multi-Model Comparison", status: "live", note: "Same prompt to 2–3 models in parallel with real wall-clock latency.", to: "/app/compare" },
      { n: 10, name: "AI Task Execution", status: "partial", note: "Agents execute text/code deliverables. No tool-use, shell, browser or calendar actions.", to: "/app/agents" },
    ],
  },
  {
    title: "2 · Creative Universe",
    features: [
      { n: 11, name: "AI Image Studio", status: "live", note: "Multiple provider chain, saved gallery, download.", to: "/app/studio" },
      { n: 12, name: "AI Video Studio", status: "pending", note: "Needs a paid video model (Kling/Runway/Veo). No free provider is wired." },
      { n: 13, name: "AI Music Composer", status: "pending", note: "Needs a music model such as MusicGen on GPU infra." },
      { n: 14, name: "AI Animation Lab", status: "pending", note: "Requires image-to-video plus a timeline renderer." },
      { n: 15, name: "AI Logo Designer", status: "partial", note: "Image prompts and HTML design output. No vector/SVG logo pipeline.", to: "/app/studio" },
      { n: 16, name: "AI Thumbnail Creator", status: "partial", note: "Prompt presets in the image/design modes; no template grid or text overlay editor.", to: "/app/studio" },
      { n: 17, name: "AI Presentation Maker", status: "live", note: "Deck mode generates navigable HTML slides, downloadable.", to: "/app/studio" },
      { n: 18, name: "AI Website Designer", status: "live", note: "Studio site mode and the live Dev Studio.", to: "/app/dev" },
      { n: 19, name: "AI 3D Creator", status: "pending", note: "Needs a mesh generator (Trellis/Hunyuan3D) and a glTF viewer pipeline." },
      { n: 20, name: "AI Brand Identity Studio", status: "pending", note: "No persisted brand kit: palette, type, voice and asset bundle are not modelled." },
    ],
  },
  {
    title: "3 · Productivity",
    features: [
      { n: 21, name: "Nexus Calendar", status: "live", note: "Month grid with real per-day open-task counts.", to: "/app/planner" },
      { n: 22, name: "Smart Task Manager", status: "live", note: "Create, prioritise, complete, delete; grouped agenda.", to: "/app/planner" },
      { n: 23, name: "AI Email Assistant", status: "partial", note: "Drafting works through chat/prompts. No Gmail/Outlook connection.", to: "/workspace" },
      { n: 24, name: "Daily Planner", status: "live", note: "AI-ordered, time-boxed plan built from your open tasks only.", to: "/app/planner" },
      { n: 25, name: "Nexus Notes", status: "live", note: "Markdown notes with tags, pinning and persistence.", to: "/app/notes" },
      { n: 26, name: "Mind Map Generator", status: "live", note: "Nested-bullet map generated from the note and saved with it.", to: "/app/notes" },
      { n: 27, name: "Project Timeline", status: "live", note: "Created→due bars computed from task timestamps.", to: "/app/planner" },
      { n: 28, name: "Smart Reminders", status: "partial", note: "Due/overdue computed live. No push notifications or background scheduling.", to: "/app/planner" },
      { n: 29, name: "Document Workspace", status: "live", note: "PDF/TXT library, Q&A, attachments in chat, comparison.", to: "/app/docs" },
      { n: 30, name: "Workflow Automation", status: "partial", note: "Templates execute on demand. No cron/scheduler or triggers.", to: "/app/agents" },
    ],
  },
  {
    title: "4 · Developer Universe",
    features: [
      { n: 31, name: "AI Code Architect", status: "live", note: "Full-document generation from a brief.", to: "/app/dev" },
      { n: 32, name: "Live Code Playground", status: "live", note: "Editor with sandboxed preview updating as you type.", to: "/app/dev" },
      { n: 33, name: "Website Builder", status: "live", note: "Generates complete self-contained HTML you can download.", to: "/app/dev" },
      { n: 34, name: "Android App Assistant", status: "pending", note: "No Android toolchain or APK build; a PWA is the only honest mobile path here." },
      { n: 35, name: "AI Debugging Center", status: "live", note: "Fix pass returns a corrected full document; review/explain actions too.", to: "/app/dev" },
      { n: 36, name: "API Development Studio", status: "partial", note: "API code can be generated and reviewed. No server to run endpoints.", to: "/app/dev" },
      { n: 37, name: "Database Designer", status: "pending", note: "No schema editor or provisioning target." },
      { n: 38, name: "GitHub Integration", status: "pending", note: "Needs a GitHub OAuth app and repo-scoped tokens; not configured." },
      { n: 39, name: "Automated Testing", status: "partial", note: "Tests are generated in the editor/chat. No test runner executes them.", to: "/app/dev" },
      { n: 40, name: "Deployment Center", status: "pending", note: "No build/deploy pipeline or hosting credentials." },
    ],
  },
  {
    title: "5 · Research & Learning",
    features: [
      { n: 41, name: "AI Study Tutor", status: "live", note: "Socratic-style explanations from an agent persona and notes.", to: "/app/study" },
      { n: 42, name: "Research Paper Analyzer", status: "live", note: "PDF extraction + grounded Q&A with page markers.", to: "/app/docs" },
      { n: 43, name: "Scientific Assistant", status: "partial", note: "Research and document tools only. No arXiv/PubMed-specific connectors." },
      { n: 44, name: "Interactive Quiz Creator", status: "live", note: "8-question quizzes with answer keys, grading and retake.", to: "/app/study" },
      { n: 45, name: "Flashcard Generator", status: "live", note: "14-card decks from your notes, flip to reveal.", to: "/app/study" },
      { n: 46, name: "PDF Intelligence", status: "live", note: "In-browser extraction with pdf.js, up to 120 pages.", to: "/app/docs" },
      { n: 47, name: "Spreadsheet Analyst", status: "live", note: "CSV parsing, column stats and grounded analysis.", to: "/app/data" },
      { n: 48, name: "Data Visualization", status: "live", note: "Charts rendered from your actual columns.", to: "/app/data" },
      { n: 49, name: "Citation Manager", status: "live", note: "Save sources from research, de-duplicated by URL, export .bib.", to: "/app/research" },
      { n: 50, name: "Learning Progress Tracker", status: "live", note: "Recorded attempts with average and best scores.", to: "/app/study" },
    ],
  },
  {
    title: "6 · Personalization",
    features: [
      { n: 51, name: "Custom AI Personality", status: "live", note: "Tone, length and language applied to every model call.", to: "/app/settings" },
      { n: 52, name: "Custom System Instructions", status: "live", note: "4,000-character standing instructions injected into all calls.", to: "/app/settings" },
      { n: 53, name: "Workspace Themes", status: "live", note: "Ivory and charcoal, persisted per device.", to: "/app/settings" },
      { n: 54, name: "Personalized Dashboard", status: "partial", note: "Live counts and quick launch. Layout is fixed, not drag-and-drop.", to: "/app" },
      { n: 55, name: "Custom AI Assistants", status: "live", note: "Personas with model and temperature, publishable to the catalog.", to: "/app/assistants" },
      { n: 56, name: "Chat Branching", status: "pending", note: "Messages are a flat list; no tree or branch-from-message." },
      { n: 57, name: "Smart Chat Folders", status: "partial", note: "Pin, rename and deep search. No folder objects.", to: "/workspace" },
      { n: 58, name: "Prompt Library", status: "live", note: "Saved prompts with composer shortcut and usage counts.", to: "/app/settings" },
      { n: 59, name: "Universal Search", status: "live", note: "⌘K over modules plus chats, reports, notes, tasks and more.", to: "/app" },
      { n: 60, name: "Conversation Export", status: "live", note: "Markdown export of the open conversation.", to: "/workspace" },
    ],
  },
  {
    title: "7 · Advanced AI Tools",
    features: [
      { n: 61, name: "Live Voice Assistant", status: "partial", note: "Browser speech in/out with spoken replies. Not duplex realtime audio.", to: "/app/voice" },
      { n: 62, name: "Speech Transcription", status: "partial", note: "Web Speech API; unavailable in browsers without it.", to: "/app/voice" },
      { n: 63, name: "Real-Time Translation", status: "live", note: "Speak or type; translated output is spoken back.", to: "/app/voice" },
      { n: 64, name: "Image Understanding", status: "live", note: "Vision models accept images in chat.", to: "/workspace" },
      { n: 65, name: "Audio Intelligence", status: "pending", note: "No audio-file analysis or music understanding pipeline." },
      { n: 66, name: "Screen Understanding", status: "pending", note: "Needs screen-capture permission and a vision pipeline." },
      { n: 67, name: "Video Summarization", status: "pending", note: "No video decoding, transcription or frame sampling." },
      { n: 68, name: "Smart File Analyzer", status: "live", note: "Attach PDF/text/CSV in chat or load into Documents.", to: "/app/docs" },
      { n: 69, name: "Browser Research Agent", status: "partial", note: "Server-side reads via r.jina.ai. No interactive clicking or logged-in browsing.", to: "/app/research" },
      { n: 70, name: "Interactive Data Assistant", status: "live", note: "Ask questions of your CSV and chart the result.", to: "/app/data" },
    ],
  },
  {
    title: "8 · Nexus OS",
    features: [
      { n: 71, name: "Universal Command Center", status: "live", note: "⌘K palette with module jumps and account-wide search.", to: "/app" },
      { n: 72, name: "Nexus Agent Marketplace", status: "live", note: "12 specialists plus a publishable assistant catalog.", to: "/app/marketplace" },
      { n: 73, name: "Plugin Marketplace", status: "pending", note: "Needs a sandboxed plugin runtime. Sharing prompts is not a plugin system." },
      { n: 74, name: "Nexus Cloud Workspace", status: "live", note: "Everything persists in your Convex account, not this browser.", to: "/app" },
      { n: 75, name: "Multi-Project Dashboard", status: "live", note: "Projects plus live counts across every module.", to: "/app" },
      { n: 76, name: "Cross-Device Sync", status: "live", note: "Server-held data syncs; device-only preferences stay local by design.", to: "/app" },
      { n: 77, name: "Team Collaboration", status: "pending", note: "No organisations, roles or shared resources." },
      { n: 78, name: "Notification Center", status: "pending", note: "No delivery channel (email/push) is configured." },
      { n: 79, name: "Global Activity Center", status: "partial", note: "Dashboard shows recent items per type, not a unified event log.", to: "/app" },
      { n: 80, name: "AI Workspace Automation", status: "partial", note: "On-demand agent templates over your saved context.", to: "/app/agents" },
    ],
  },
  {
    title: "9 · Premium Experience",
    features: [
      { n: 81, name: "Ultra-Minimal Chat Mode", status: "pending", note: "No metadata-hiding toggle yet." },
      { n: 82, name: "Focus Mode", status: "pending", note: "No distraction-free layout switch." },
      { n: 83, name: "Beautiful Response Animations", status: "live", note: "Message entry, typing dots and page transitions.", to: "/workspace" },
      { n: 84, name: "Advanced Markdown Renderer", status: "live", note: "GFM tables, code highlighting, safe data-URL images.", to: "/workspace" },
      { n: 85, name: "Premium Code Blocks", status: "live", note: "Language label, copy, download, word wrap, themed palette.", to: "/workspace" },
      { n: 86, name: "Split-Screen Workspace", status: "partial", note: "Chat + files column; editor + preview. Not arbitrary panes.", to: "/app/dev" },
      { n: 87, name: "Multi-Window Interface", status: "pending", note: "Single-document app; no detached panes." },
      { n: 88, name: "Custom Keyboard Shortcuts", status: "partial", note: "⌘K and ⌘1–⌘9 are fixed, not rebindable.", to: "/app" },
      { n: 89, name: "Accessibility Mode", status: "live", note: "Text scale, reduced motion and forced link underlines.", to: "/app/settings" },
      { n: 90, name: "Advanced Settings Center", status: "live", note: "Instructions, style, prompts, appearance, accessibility, data controls.", to: "/app/settings" },
    ],
  },
  {
    title: "10 · Experimental Future Lab",
    features: [
      { n: 91, name: "Nexus Neural Workspace", status: "pending", note: "No node-based canvas or embedding space." },
      { n: 92, name: "Nexus Agent Swarm", status: "live", note: "Approval-gated multi-agent runs with a persisted trace.", to: "/app/agents" },
      { n: 93, name: "Nexus Knowledge Graph", status: "pending", note: "No entity extraction, graph store or visualiser." },
      { n: 94, name: "Nexus Creative Intelligence", status: "partial", note: "Creative presets and agent personas, not a dedicated creative engine.", to: "/app/studio" },
      { n: 95, name: "Nexus Research Network", status: "partial", note: "Wikipedia as the live corpus; not a multi-provider network.", to: "/app/research" },
      { n: 96, name: "Nexus Workflow Designer", status: "pending", note: "No visual workflow graph or trigger system." },
      { n: 97, name: "Nexus Simulation Lab", status: "pending", note: "No sandboxed execution to simulate against." },
      { n: 98, name: "Nexus Smart Memory", status: "partial", note: "Scoped, muteable memory; no automatic salience or decay.", to: "/app/memory" },
      { n: 99, name: "Nexus Universal Assistant", status: "live", note: "One chat with memory, attachments, vision and verification.", to: "/workspace" },
      { n: 100, name: "Nexus Innovation Lab", status: "pending", note: "An umbrella label; no distinct module is built." },
    ],
  },
];

// Flat list used for the live/partial/pending tallies at the top of the page.
const ALL = CATEGORIES.flatMap((c) => c.features);

const STATUS_META: Record<Status, { label: string; icon: typeof CheckCircle2; className: string }> = {
  live: { label: "Live", icon: CheckCircle2, className: "text-emerald-600 dark:text-emerald-400" },
  partial: { label: "Partial", icon: MinusCircle, className: "text-amber-600 dark:text-amber-400" },
  pending: { label: "Pending", icon: CircleDashed, className: "text-muted-foreground" },
};

export default function Coverage() {
  const [filter, setFilter] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      live: ALL.filter((f) => f.status === "live").length,
      partial: ALL.filter((f) => f.status === "partial").length,
      pending: ALL.filter((f) => f.status === "pending").length,
    }),
    [],
  );

  const visible = (features: Feature[]) =>
    features.filter(
      (f) =>
        (filter === "all" || f.status === filter) &&
        (!query.trim() ||
          f.name.toLowerCase().includes(query.trim().toLowerCase()) ||
          f.note.toLowerCase().includes(query.trim().toLowerCase())),
    );

  return (
    <AppShell>
      <PageHeader
        eyebrow="Coverage ledger"
        title="All 100 requested features, honestly marked"
        subtitle="This page is generated from the same source as the app, and it is the authoritative answer to what NovaNexus V2.27 actually does. Anything marked pending has no button anywhere in the product."
        icon={ListChecks}
        actions={<Badge tone="warn">{counts.live} live · {counts.partial} partial</Badge>}
      />

      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6 sm:px-8">
        <Panel>
          <p className="text-[0.84rem] leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Not all 100 are implemented.</span> Of the 100
            items requested, {counts.live} are fully functional, {counts.partial} are partially
            implemented with the limitation stated next to them, and {counts.pending} are not built.
            Partial items are labelled in the UI too, so a label here never overstates a feature.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(["live", "partial", "pending"] as const).map((s) => (
              <div key={s} className="rounded-xl border border-border/70 bg-secondary/30 px-2.5 py-2">
                <p className="font-mono text-lg">{counts[s]}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Creative expansion (this phase)">
          <p className="text-[0.84rem] leading-relaxed text-muted-foreground">
            The Nexus Video Editor at <Link to="/app/video" className="text-primary underline-offset-2 hover:underline">/app/video</Link>{" "}
            is real and local: import footage, trim, split, reorder, crossfade, key out green, add subtitles,
            mix volume, switch between 16:9 / 9:16 / 1:1 and export WebM via canvas + WebAudio +
            MediaRecorder. It uses no FFmpeg, so MP4/H.264, stabilisation, keyframes, colour grading,
            background removal and local AI models are <span className="text-foreground">not</span> implemented.
          </p>
          <div className="mt-2 grid gap-1.5 text-[0.8rem] text-muted-foreground sm:grid-cols-2">
            {[
              ["Video editor capabilities", "10 of 15 specified"],
              ["100 new category features", "0 of 100 delivered"],
              ["New workspaces this phase", "1 (Video Editor)"],
              ["Known export limit", "WebM only, real-time"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/30 px-2.5 py-1.5">
                <span>{label}</span>
                <span className="font-medium text-foreground">{value}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.78rem] leading-relaxed text-muted-foreground">
            The 100 requested additions across filmmaking, audio, photography, publishing, business,
            productivity, education, developer, research and experimental categories were not built in
            this phase and remain pending. Shipping them as empty workspaces would be the fake feature
            problem this product exists to avoid.
          </p>
        </Panel>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter the ledger…"
              className={inputClass + " pl-8"}
            />
          </div>
          {(["all", "live", "partial", "pending"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] capitalize transition-colors",
                filter === f
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground",
              )}
            >
              {f}
            </button>
          ))}
        </div>

        {CATEGORIES.map((cat) => {
          const rows = visible(cat.features);
          if (rows.length === 0) return null;
          return (
            <Panel key={cat.title} title={cat.title} hint={`${rows.length} shown`}>
              <ul className="space-y-1">
                {rows.map((f) => {
                  const meta = STATUS_META[f.status];
                  const Icon = meta.icon;
                  return (
                    <li
                      key={f.n}
                      className="flex items-start gap-2 rounded-xl border border-border/60 bg-secondary/20 px-2.5 py-2"
                    >
                      <Icon className={cn("mt-0.5 size-3.5 shrink-0", meta.className)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-1.5">
                          <span className="font-mono text-[10px] text-muted-foreground/70">
                            {String(f.n).padStart(3, "0")}
                          </span>
                          <span className="text-[0.82rem] font-medium">{f.name}</span>
                          <span className={cn("text-[9.5px] uppercase tracking-wide", meta.className)}>
                            {meta.label}
                          </span>
                          {f.to && (
                            <Link
                              to={f.to}
                              className="ml-auto text-[10px] text-primary underline-offset-2 hover:underline"
                            >
                              open
                            </Link>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted-foreground">
                          {f.note}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>
    </AppShell>
  );
}
