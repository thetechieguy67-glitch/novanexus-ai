import { api } from "@/convex/_generated/api";
import { NAV } from "@/lib/nav";
import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, FolderPlus, LayoutDashboard, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, inputClass, NeonButton, PageHeader, Panel } from "./kit";

export default function Dashboard() {
  const conversations = useQuery(api.conversations.list);
  const research = useQuery(api.library.listResearch);
  const studio = useQuery(api.library.listStudio);
  const documents = useQuery(api.library.listDocuments);
  const memories = useQuery(api.library.listMemories);
  const assistants = useQuery(api.library.listAssistants);
  const projects = useQuery(api.library.listProjects);
  const createProject = useMutation(api.library.createProject);
  const deleteProject = useMutation(api.library.deleteProject);

  const [projectName, setProjectName] = useState("");
  const [busy, setBusy] = useState(false);

  const stats = [
    { label: "Chats", value: conversations?.length ?? 0, to: "/workspace" },
    { label: "Research reports", value: research?.length ?? 0, to: "/app/research" },
    { label: "Studio items", value: studio?.length ?? 0, to: "/app/studio" },
    { label: "Documents", value: documents?.length ?? 0, to: "/app/docs" },
    { label: "Assistants", value: assistants?.length ?? 0, to: "/app/assistants" },
    { label: "Memories", value: memories?.length ?? 0, to: "/app/memory" },
  ];

  async function addProject() {
    const name = projectName.trim();
    if (!name) {
      toast.error("Name the project first.");
      return;
    }
    setBusy(true);
    try {
      await createProject({ name });
      setProjectName("");
      toast.success("Project created");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create project");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="NovaNexus AI OS"
        title="Command centre"
        subtitle="One workspace for research, creation, analysis and voice. Everything below is live data from your account — no mock numbers."
        icon={LayoutDashboard}
        actions={<Badge tone="live">Signed in</Badge>}
      />

      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-transparent p-3.5 transition-all hover:-translate-y-0.5 hover:border-indigo-400/40"
            >
              <p className="text-2xl font-semibold tracking-tight">{s.value}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                {s.label}
                <ArrowUpRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </p>
            </Link>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Quick launch" className="lg:col-span-1">
            <div className="space-y-1.5">
              {NAV.filter((n) => n.to !== "/app").map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
                >
                  <span className={`flex size-6 items-center justify-center rounded-md bg-gradient-to-br ${n.accent} text-white`}>
                    <n.icon className="size-3.5" />
                  </span>
                  <span className="flex-1">{n.label}</span>
                  <span className="text-[10px] text-muted-foreground/60">{n.short}</span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel title="Recent research" className="lg:col-span-1">
            {research?.length === 0 ? (
              <p className="text-xs text-muted-foreground">No reports yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {research?.slice(0, 5).map((r) => (
                  <li key={r._id}>
                    <Link
                      to="/app/research"
                      className="block rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-white/[0.05]"
                    >
                      <span className="block truncate">{r.topic}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {r.depth} · {r.status} · {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Recent chats" className="lg:col-span-1">
            {conversations?.length === 0 ? (
              <p className="text-xs text-muted-foreground">Start a chat to see it here.</p>
            ) : (
              <ul className="space-y-1.5">
                {conversations?.slice(0, 6).map((c) => (
                  <li key={c._id}>
                    <Link
                      to="/workspace"
                      className="block truncate rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-white/[0.05]"
                    >
                      {c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Project workspaces" hint="group your work">
          <div className="mb-3 flex gap-2">
            <input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void addProject();
              }}
              placeholder="New project name…"
              className={inputClass}
            />
            <NeonButton onClick={() => void addProject()} loading={busy}>
              <FolderPlus className="size-4" /> Add
            </NeonButton>
          </div>

          {projects?.length === 0 ? (
            <Empty
              icon={FolderPlus}
              title="No projects yet"
              body="Projects are a lightweight way to keep named workstreams. Chats, reports and studio items are still searchable individually."
            />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {projects?.map((p) => (
                <div
                  key={p._id}
                  className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
                >
                  <span className="text-lg">{p.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => void deleteProject({ id: p._id })}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:text-rose-300 group-hover:opacity-100"
                    aria-label="Delete project"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
