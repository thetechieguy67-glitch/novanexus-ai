import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ModelPicker } from "@/components/ModelPicker";
import { MessageBubble } from "@/components/MessageBubble";
import { WorkspaceFiles } from "@/components/WorkspaceFiles";
import { StatsDialog } from "@/components/StatsDialog";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery, useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  CAPABILITY_META,
  DEFAULT_MODEL_SLUG,
  FREE_MODEL_COUNT,
  MODEL_COUNT,
  getModelBySlug,
  type ModelCapability,
} from "@/lib/models";
import { cn } from "@/lib/utils";
import {
  Brain,
  ChevronsUpDown,
  Clapperboard,
  Code2,
  Download,
  Sparkles,
  Eye,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  Send,
  SquareArrowOutUpRight,
  Sun,
  Trash2,
  Type,
  Users,
  Volume2,
} from "lucide-react";

const CAP_ICONS: Record<ModelCapability, typeof Type> = {
  text: Type,
  code: Code2,
  web: Globe,
  reasoning: Brain,
  vision: Eye,
  image: ImageIcon,
  video: Clapperboard,
  audio: Volume2,
  files: FileText,
};

function deriveCapability(
  model: { capabilities: ModelCapability[] } | undefined,
  preferred: ModelCapability,
): ModelCapability {
  if (!model) return "text";
  return model.capabilities.includes(preferred)
    ? preferred
    : model.capabilities[0];
}

export default function Workspace() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [activeId, setActiveId] = useState<Id<"conversations"> | null>(null);
  const [input, setInput] = useState("");
  const [modelSlug, setModelSlug] = useState(DEFAULT_MODEL_SLUG);
  const [capability, setCapability] = useState<ModelCapability>("text");
  const [search, setSearch] = useState("");
  const [statsOpen, setStatsOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof window !== "undefined" && localStorage.getItem("nova-theme") === "dark"
      ? "dark"
      : "light",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("nova-theme", theme);
  }, [theme]);

  const conversations = useQuery(api.conversations.list, {});
  const messages = useQuery(
    api.messages.list,
    activeId ? { conversationId: activeId } : "skip",
  );
  const files = useQuery(api.files.list, {});

  const createConversation = useMutation(api.conversations.create);
  const removeConversation = useMutation(api.conversations.remove);
  const togglePin = useMutation(api.conversations.togglePin);
  const renameConversation = useMutation(api.conversations.rename);
  const deleteFile = useMutation(api.files.remove);
  const upsertFile = useMutation(api.files.upsert);
  const setFeedbackMut = useMutation(api.messages.setFeedback);
  const truncateAfterMut = useMutation(api.messages.truncateAfter);
  const searchResults = useQuery(
    api.insights.globalSearch,
    search.trim().length > 1 ? { q: search } : "skip",
  );
  const sendChat = useAction(api.chat.send);
  const sendImage = useAction(api.media.generateImage);
  const sendVideo = useAction(api.media.generateVideo);

  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages?.length]);

  const model = getModelBySlug(modelSlug);
  useEffect(() => {
    setCapability((c) => deriveCapability(model, c));
  }, [modelSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibleConversations = useMemo(() => {
    if (!conversations) return [];
    const q = search.trim().toLowerCase();
    return q
      ? conversations.filter((c) => c.title.toLowerCase().includes(q))
      : conversations;
  }, [conversations, search]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    let convId = activeId;
    try {
      if (!convId) {
        convId = await createConversation({ modelSlug });
        setActiveId(convId);
      }
      setInput("");
      if (capability === "image") {
        await sendImage({ conversationId: convId, message: text, modelSlug });
      } else if (capability === "video") {
        await sendVideo({ conversationId: convId, message: text, modelSlug });
      } else {
        await sendChat({
          conversationId: convId,
          message: text,
          modelSlug,
          capability,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message");
      setInput(text);
      convId === null && setActiveId(null);
    }
    void convId;
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const handleFeedback = (id: string, feedback: "up" | "down" | "none") => {
    void setFeedbackMut({ id: id as Id<"messages">, feedback });
  };

  const handleRegenerate = async () => {
    if (!activeId || !messages) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const cap = (lastUser.capability as ModelCapability | undefined) ?? capability;
    try {
      await truncateAfterMut({ conversationId: activeId, afterId: lastUser._id });
      if (cap === "image") {
        await sendImage({ conversationId: activeId, message: lastUser.content, modelSlug });
      } else if (cap === "video") {
        await sendVideo({ conversationId: activeId, message: lastUser.content, modelSlug });
      } else {
        await sendChat({
          conversationId: activeId,
          message: lastUser.content,
          modelSlug,
          capability: cap,
          resendOnly: true,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Regenerate failed");
    }
  };

  const handleSaveImage = (url: string) => {
    void upsertFile({
      name: `nova-image-${Date.now()}.png`,
      content: url,
      language: "image",
      conversationId: activeId ?? undefined,
    })
      .then(() => toast.success("Image saved to workspace files"))
      .catch(() => toast.error("Could not save image"));
  };

  const handleRenameFile = (id: Id<"workspaceFiles">, name: string) => {
    const f = files?.find((x) => x._id === id);
    if (!f) return;
    void upsertFile({ id, name, content: f.content, language: f.language, conversationId: f.conversationId });
  };

  const handleExport = () => {
    if (!messages?.length) return;
    const conv = conversations?.find((c) => c._id === activeId);
    const lines = [
      `# ${conv?.title ?? "NovaNexus chat"}`,
      `*Exported from NovaNexus V2.26 · ${new Date().toLocaleString()}*`,
      ...messages.map((m) =>
        m.role === "user"
          ? `## 🧑 You\n\n${m.content}`
          : `## 🤖 NovaNexus${m.modelSlug ? ` (${getModelBySlug(m.modelSlug)?.name ?? m.modelSlug})` : ""}\n\n${m.content}`,
      ),
    ];
    const blob = new Blob([lines.join("\n\n---\n\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(conv?.title ?? "novanexus-chat").replace(/[^\w-]+/g, "-").slice(0, 40)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Chat exported as Markdown");
  };

  const lastAssistantId = useMemo(
    () =>
      [...(messages ?? [])]
        .reverse()
        .find((m) => m.role === "assistant" && !m.pending)?._id,
    [messages],
  );

  return (
    <>
      <StatsDialog open={statsOpen} onOpenChange={setStatsOpen} />
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <SidebarContent
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        conversations={visibleConversations}
        activeId={activeId}
        onSelect={setActiveId}
        onCreate={async () => {
          const id = await createConversation({ modelSlug });
          setActiveId(id);
        }}
        onDelete={async (id) => {
          await removeConversation({ id });
          if (activeId === id) setActiveId(null);
        }}
        onPin={(id) => void togglePin({ id })}
        onRename={async (id, title) => {
          await renameConversation({ id, title });
        }}
        search={search}
        setSearch={setSearch}
        user={user ?? null}
        onSignOut={handleSignOut}
        onOpenStats={() => setStatsOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        searchResults={searchResults}
      />

      {/* Mobile conversations drawer */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-[84vw] max-w-80 gap-0 p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">Your NovaNexus chat history</SheetDescription>
          <SidebarContent
            collapsed={false}
            setCollapsed={setCollapsed}
            conversations={visibleConversations}
            activeId={activeId}
            onSelect={(id) => {
              setActiveId(id);
              setSidebarOpen(false);
            }}
            onCreate={async () => {
              const id = await createConversation({ modelSlug });
              setActiveId(id);
              setSidebarOpen(false);
            }}
            onDelete={async (id) => {
              await removeConversation({ id });
              if (activeId === id) setActiveId(null);
            }}
            onPin={(id) => void togglePin({ id })}
            onRename={async (id, title) => {
              await renameConversation({ id, title });
            }}
            search={search}
            setSearch={setSearch}
            user={user ?? null}
            onSignOut={handleSignOut}
            onOpenStats={() => setStatsOpen(true)}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            searchResults={searchResults}
            inSheet
          />
        </SheetContent>
      </Sheet>

      {/* Mobile workspace files drawer */}
      <Sheet open={filesOpen} onOpenChange={setFilesOpen}>
        <SheetContent side="right" className="flex w-[88vw] max-w-sm flex-col gap-0 p-0">
          <SheetTitle className="sr-only">Workspace files</SheetTitle>
          <SheetDescription className="sr-only">Files NovaNexus created for you</SheetDescription>
          <div className="flex h-14 shrink-0 items-center gap-2 border-b pr-12 pl-4">
            <FolderOpen className="size-4 text-primary" />
            <h2 className="text-sm font-semibold">Workspace files</h2>
            <Badge variant="secondary" className="ml-auto rounded-full">
              {files?.length ?? 0}
            </Badge>
          </div>
          <WorkspaceFiles
            files={files ?? []}
            onDelete={(id) => void deleteFile({ id })}
            onRename={handleRenameFile}
            activeConversationId={activeId ?? undefined}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ------------------------------------------------ Header */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur">
          <Button
            variant="ghost"
            size="icon"
            className="size-8 md:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 md:inline-flex"
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </Button>
          <Separator orientation="vertical" className="h-5" />
          <ModelPicker value={modelSlug} onChange={setModelSlug} />

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 gap-2 rounded-full border border-border/70 bg-background px-3 shadow-bubble"
              >
                {(() => {
                  const Icon = CAP_ICONS[capability];
                  return <Icon className="size-3.5 text-primary" />;
                })()}
                <span className="hidden text-sm font-medium min-[420px]:inline">
                  {CAPABILITY_META[capability].label}
                </span>
                <ChevronsUpDown className="size-3.5 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[min(18rem,calc(100vw-1.5rem))] p-2 shadow-pop">
              {(Object.keys(CAPABILITY_META) as ModelCapability[]).map((cap) => {
                const Icon = CAP_ICONS[cap];
                const active = cap === capability;
                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setCapability(cap)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-accent",
                      active && "bg-accent",
                    )}
                  >
                    <Icon className="mt-0.5 size-4 text-primary" />
                    <div>
                      <p className="text-sm font-medium">{CAPABILITY_META[cap].label}</p>
                      <p className="text-xs text-muted-foreground">
                        {CAPABILITY_META[cap].description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 lg:inline-flex"
            title="Export chat as Markdown"
            disabled={!messages?.length}
            onClick={handleExport}
          >
            <Download className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto size-8 lg:hidden"
            onClick={() => setFilesOpen(true)}
          >
            <FolderOpen className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto hidden h-8 gap-1.5 rounded-full px-3 text-xs lg:inline-flex"
            onClick={() => navigate("/app")}
            title="Open the NovaNexus OS dashboard"
          >
            <Sparkles className="size-3.5 text-primary" />
            AI OS
          </Button>
          <Badge
            variant="secondary"
            className="hidden h-6 rounded-full px-2.5 text-[11px] font-medium lg:flex"
          >
            NovaNexus V2.26
          </Badge>
        </header>

        {/* ------------------------------------------------ Body */}
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-3 py-5 sm:px-4 sm:py-6">
                {!activeId || !messages || messages.length === 0 ? (
                  <WelcomeState
                    onPick={(t) => {
                      setInput(t);
                      taRef.current?.focus();
                    }}
                  />
                ) : (
                  messages.map((m) => (
                    <MessageBubble
                      key={m._id}
                      message={m}
                      isLastAssistant={m._id === lastAssistantId}
                      onFeedback={handleFeedback}
                      onRegenerate={handleRegenerate}
                      onSaveImage={handleSaveImage}
                    />
                  ))
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Composer */}
            <div className="shrink-0 border-t bg-background/70 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-4 sm:pb-4">
              <div className="mx-auto w-full max-w-3xl">
                <div className="rounded-2xl border bg-card p-2 shadow-card transition-colors focus-within:border-primary/40">
                  <Textarea
                    ref={taRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      capability === "image"
                        ? "Describe the image to generate…"
                        : capability === "video"
                          ? "Describe the video you want to direct…"
                          : capability === "audio"
                            ? "Describe the sound or track to design…"
                            : capability === "web"
                              ? "Describe the website to build…"
                              : capability === "files"
                                ? "Describe the file to create (include a filename)…"
                                : "Message NovaNexus…"
                    }
                    className="min-h-[52px] resize-none border-0 bg-transparent px-3 py-2 text-base shadow-none focus-visible:ring-0 sm:text-[0.925rem]"
                    rows={2}
                  />
                  <div className="flex items-center justify-between px-1 pb-1">
                    <p className="hidden text-[11px] text-muted-foreground sm:block">
                      {capability === "image" || capability === "video"
                        ? "Runs a dedicated generation pipeline"
                        : "Enter to send · Shift+Enter for a new line"}
                    </p>
                    <Button
                      size="icon"
                      className="size-9 rounded-full"
                      disabled={!input.trim() || messages === undefined}
                      onClick={() => void handleSend()}
                    >
                      <Send className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Files column */}
          <aside className="hidden w-72 shrink-0 flex-col border-l bg-sidebar lg:flex">
            <div className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
              <FolderOpen className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">Workspace files</h2>
              <Badge variant="secondary" className="ml-auto rounded-full">
                {files?.length ?? 0}
              </Badge>
            </div>
            <WorkspaceFiles
              files={files ?? []}
              onDelete={(id) => void deleteFile({ id })}
              onRename={handleRenameFile}
              activeConversationId={activeId ?? undefined}
            />
          </aside>
        </div>
      </div>
    </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

function SidebarContent(props: {
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
  conversations: { _id: Id<"conversations">; title: string; pinned?: boolean }[];
  activeId: Id<"conversations"> | null;
  onSelect: (id: Id<"conversations">) => void;
  onCreate: () => void;
  onDelete: (id: Id<"conversations">) => void;
  onPin: (id: Id<"conversations">) => void;
  onRename: (id: Id<"conversations">, title: string) => void;
  search: string;
  setSearch: (s: string) => void;
  user: { name?: string; email?: string; image?: string } | null;
  onSignOut: () => void;
  onOpenStats: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  searchResults?:
    | {
        chats: { id: Id<"conversations">; title: string }[];
        messages: { conversationId: Id<"conversations">; title: string; snippet: string }[];
      }
    | undefined;
  inSheet?: boolean;
}) {
  const [editingId, setEditingId] = useState<Id<"conversations"> | null>(null);
  const [draft, setDraft] = useState("");

  if (props.collapsed) {
    return (
      <div className="hidden h-full w-[68px] shrink-0 flex-col items-center gap-2 border-r bg-sidebar py-3 md:flex">
        <NovaMark />
        <Button variant="ghost" size="icon" className="size-9 rounded-xl" onClick={props.onCreate}>
          <Plus className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" className="size-9 rounded-xl" onClick={() => props.setCollapsed(false)}>
          <PanelLeftOpen className="size-4" />
        </Button>
        <div className="mt-auto flex flex-col items-center gap-2">
          <UserAvatar user={props.user} />
          <Button variant="ghost" size="icon" className="size-9 rounded-xl" onClick={props.onSignOut}>
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "h-full w-72 shrink-0 flex-col bg-sidebar",
        props.inSheet ? "flex" : "hidden md:flex",
      )}
    >
      <div
        className={cn(
          "flex h-14 shrink-0 items-center gap-2 border-b px-3",
          props.inSheet && "pr-12",
        )}
      >
        <NovaMark />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">NovaNexus</p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            V2.26
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-8"
          title="Workspace insights"
          onClick={props.onOpenStats}
        >
          <Users className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          title={props.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={props.onToggleTheme}
        >
          {props.theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
        <Button variant="ghost" size="icon" className="size-8" onClick={props.onCreate}>
          <Plus className="size-4" />
        </Button>
      </div>

      <div className="p-3 pb-2">
        <Button
          className="w-full justify-start gap-2 rounded-xl shadow-bubble"
          variant="outline"
          onClick={props.onCreate}
        >
          <Plus className="size-4 text-primary" />
          New chat
        </Button>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            value={props.search}
            onChange={(e) => props.setSearch(e.target.value)}
            placeholder="Search chats & messages"
            className="h-9 w-full rounded-xl border bg-background pl-9 pr-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/40 sm:text-sm"
          />
        </div>

        {props.searchResults && (
          <div className="mt-2 space-y-1">
            <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Deep results
            </p>
            {props.searchResults.chats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => props.onSelect(c.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent"
              >
                <MessageSquare className="size-3.5 shrink-0 text-primary" />
                <span className="truncate text-xs">{c.title}</span>
              </button>
            ))}
            {props.searchResults.messages.map((h, i) => (
              <button
                key={h.conversationId + ":" + i}
                type="button"
                onClick={() => props.onSelect(h.conversationId)}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent"
              >
                <Search className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">{h.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{h.snippet}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-0.5 px-3 pb-3">
          {props.conversations.map((c) => (
            <ConversationRow
              key={c._id}
              conv={c}
              active={c._id === props.activeId}
              onSelect={() => props.onSelect(c._id)}
              onDelete={() => props.onDelete(c._id)}
              onPin={() => props.onPin(c._id)}
              editing={editingId === c._id}
              draft={draft}
              setDraft={setDraft}
              startEdit={() => {
                setEditingId(c._id);
                setDraft(c.title);
              }}
              commitEdit={() => {
                if (draft.trim()) props.onRename(c._id, draft.trim());
                setEditingId(null);
              }}
              cancelEdit={() => setEditingId(null)}
            />
          ))}
          {props.conversations.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              No conversations yet.
            </p>
          )}
        </div>
      </ScrollArea>

      <div className="border-t p-3">
        <div className="flex items-center gap-2.5">
          <UserAvatar user={props.user} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{props.user?.name ?? "Account"}</p>
            <p className="truncate text-xs text-muted-foreground">
              {props.user?.email ?? "signed in"}
            </p>
          </div>
          <Button variant="ghost" size="icon" className="size-8" onClick={props.onSignOut}>
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function ConversationRow({
  conv,
  active,
  onSelect,
  onDelete,
  onPin,
  editing,
  draft,
  setDraft,
  startEdit,
  commitEdit,
  cancelEdit,
}: {
  conv: { _id: Id<"conversations">; title: string; pinned?: boolean };
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onPin: () => void;
  editing: boolean;
  draft: string;
  setDraft: (s: string) => void;
  startEdit: () => void;
  commitEdit: () => void;
  cancelEdit: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-1 rounded-xl px-2 py-2 pl-2.5 transition-colors",
        active ? "bg-accent" : "hover:bg-sidebar-accent",
      )}
    >
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            if (e.key === "Escape") cancelEdit();
          }}
          className="h-6 w-full rounded-md border bg-background px-1.5 text-sm outline-none focus:border-primary/40"
        />
      ) : (
        <>
          <button
            type="button"
            onClick={onSelect}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <MessageSquare
              className={cn(
                "size-3.5 shrink-0",
                active ? "text-primary" : "text-muted-foreground",
              )}
            />
            <span className={cn("truncate text-sm", active && "font-medium")}>
              {conv.title}
            </span>
          </button>
          {conv.pinned && <Pin className="size-3 shrink-0 text-primary" />}
          <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPin();
              }}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
              title="Pin / unpin"
            >
              <Pin className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="rounded-md p-1 text-muted-foreground hover:text-destructive"
              title="Delete"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function NovaMark() {
  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-sky-500 text-primary-foreground shadow-bubble">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
      </svg>
    </div>
  );
}

function UserAvatar({
  user,
}: {
  user: { name?: string; email?: string; image?: string } | null | undefined;
}) {
  const label = (user?.name ?? user?.email ?? "N")[0]?.toUpperCase() ?? "N";
  return user?.image ? (
    <img src={user.image} alt="" className="size-9 rounded-full border object-cover" />
  ) : (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {label}
    </div>
  );
}

function WelcomeState({ onPick }: { onPick: (text: string) => void }) {
  const suggestions = [
    { icon: Type, title: "Draft a launch announcement", text: "Draft a product-launch announcement for a smart water bottle" },
    { icon: Code2, title: "Debug my React hook", text: "My useEffect runs twice in React 19 — why, and how do I fix it?" },
    { icon: Globe, title: "Build a landing page", text: "Build a one-page website for a coffee roastery called Ember" },
    { icon: ImageIcon, title: "Generate art", text: "A neon cyberpunk alley in the rain, cinematic lighting, ultra detailed" },
  ];
  return (
    <div className="flex flex-col items-center pb-10 pt-6 text-center sm:pb-16 sm:pt-10">
      <div className="speaking-pulse flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-sky-500 text-primary-foreground shadow-card">
        <NovaMarkSvg />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight">
        Welcome to <span className="text-gradient">NovaNexus</span>
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {MODEL_COUNT} models · {FREE_MODEL_COUNT} free · text, code, images, video & files
      </p>
      <div className="mt-7 grid w-full gap-2.5 sm:grid-cols-2">
        {suggestions.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onPick(s.text)}
            className="group rounded-2xl border bg-card p-3.5 text-left shadow-bubble transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card"
          >
            <div className="flex items-center gap-2">
              <s.icon className="size-4 text-primary" />
              <span className="text-sm font-medium">{s.title}</span>
              <SquareArrowOutUpRight className="ml-auto size-3.5 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function NovaMarkSvg() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
    </svg>
  );
}
