import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

// ---------------------------------------------------------------------------
// NovaNexus OS library: projects, assistants, long-term memory, research runs,
// studio items and documents. Every row is scoped to the signed-in user.
// ---------------------------------------------------------------------------

async function requireUser(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not signed in");
  return userId;
}

// ------------------------------ Projects ----------------------------------

export const listProjects = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("projects")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.updatedAt - a.updatedAt));
  },
});

export const createProject = mutation({
  args: {
    name: v.string(),
    emoji: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    return ctx.db.insert("projects", {
      userId,
      name: args.name.trim() || "Untitled project",
      emoji: args.emoji ?? "🗂️",
      description: args.description ?? "",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateProject = mutation({
  args: {
    id: v.id("projects"),
    name: v.optional(v.string()),
    emoji: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.name !== undefined) patch.name = args.name.trim() || "Untitled project";
    if (args.emoji !== undefined) patch.emoji = args.emoji;
    if (args.description !== undefined) patch.description = args.description;
    await ctx.db.patch(args.id, patch);
  },
});

export const deleteProject = mutation({
  args: { id: v.id("projects") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ----------------------------- Assistants ---------------------------------

export const listAssistants = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("assistants")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.updatedAt - a.updatedAt));
  },
});

export const saveAssistant = mutation({
  args: {
    id: v.optional(v.id("assistants")),
    name: v.string(),
    emoji: v.string(),
    systemPrompt: v.string(),
    modelSlug: v.string(),
    temperature: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    if (args.id) {
      const row = await ctx.db.get(args.id);
      if (!row || row.userId !== userId) throw new Error("Not found");
      await ctx.db.patch(args.id, {
        name: args.name,
        emoji: args.emoji,
        systemPrompt: args.systemPrompt,
        modelSlug: args.modelSlug,
        temperature: args.temperature,
        updatedAt: now,
      });
      return args.id;
    }
    return ctx.db.insert("assistants", {
      userId,
      name: args.name.trim() || "Untitled assistant",
      emoji: args.emoji || "🤖",
      systemPrompt: args.systemPrompt,
      modelSlug: args.modelSlug,
      temperature: args.temperature,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const deleteAssistant = mutation({
  args: { id: v.id("assistants") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ------------------------------- Memory -----------------------------------

export const listMemories = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("memories")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const addMemory = mutation({
  args: { text: v.string(), kind: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const text = args.text.trim();
    if (!text) throw new Error("Memory is empty");
    return ctx.db.insert("memories", {
      userId,
      text: text.slice(0, 600),
      kind: args.kind ?? "fact",
      createdAt: Date.now(),
    });
  },
});

export const deleteMemory = mutation({
  args: { id: v.id("memories") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

/** Internal: the memory block injected into chat / agent system prompts. */
export const memoryBlock = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const rows = await ctx.db
      .query("memories")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    if (rows.length === 0) return "";
    const recent = rows.slice(-40).map((r) => "- " + r.text);
    return (
      "Long-term memory about this user (durable facts and preferences, " +
      "use them when relevant and never contradict them):\n" +
      recent.join("\n")
    );
  },
});

// --------------------------- Video projects -------------------------------

export const listVideoProjects = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("videoProjects")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.updatedAt - a.updatedAt));
  },
});

export const saveVideoProject = mutation({
  args: {
    id: v.optional(v.id("videoProjects")),
    name: v.string(),
    aspect: v.string(),
    timeline: v.string(),
    thumbnail: v.optional(v.string()),
    duration: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    const payload = {
      name: args.name.trim().slice(0, 120) || "Untitled edit",
      aspect: args.aspect,
      timeline: args.timeline.slice(0, 400_000),
      thumbnail: args.thumbnail?.slice(0, 90_000),
      duration: args.duration,
      updatedAt: now,
    };
    if (args.id) {
      const row = await ctx.db.get(args.id);
      if (!row || row.userId !== userId) throw new Error("Not found");
      await ctx.db.patch(args.id, payload);
      return args.id;
    }
    return ctx.db.insert("videoProjects", {
      userId,
      ...payload,
      createdAt: now,
    });
  },
});

export const deleteVideoProject = mutation({
  args: { id: v.id("videoProjects") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ---------------------------- Productivity --------------------------------

export const listTasks = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("tasks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) =>
        rows.sort((a, b) => (a.due ?? Number.MAX_SAFE_INTEGER) - (b.due ?? Number.MAX_SAFE_INTEGER)),
      );
  },
});

export const createTask = mutation({
  args: {
    title: v.string(),
    notes: v.optional(v.string()),
    due: v.optional(v.number()),
    priority: v.string(),
    project: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const title = args.title.trim();
    if (!title) throw new Error("A task needs a title.");
    return ctx.db.insert("tasks", {
      userId,
      title: title.slice(0, 200),
      notes: args.notes?.slice(0, 2000),
      due: args.due,
      priority: args.priority,
      project: args.project?.slice(0, 60),
      status: "open",
      createdAt: Date.now(),
    });
  },
});

export const toggleTask = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    const done = row.status === "done";
    await ctx.db.patch(args.id, {
      status: done ? "open" : "done",
      completedAt: done ? undefined : Date.now(),
    });
  },
});

export const updateTask = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    notes: v.optional(v.string()),
    due: v.optional(v.number()),
    priority: v.optional(v.string()),
    project: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    const patch: Record<string, unknown> = {};
    if (args.title !== undefined) patch.title = args.title.slice(0, 200);
    if (args.notes !== undefined) patch.notes = args.notes.slice(0, 2000);
    if (args.due !== undefined) patch.due = args.due;
    if (args.priority !== undefined) patch.priority = args.priority;
    if (args.project !== undefined) patch.project = args.project.slice(0, 60);
    await ctx.db.patch(args.id, patch);
  },
});

export const deleteTask = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// -------------------------------- Notes -----------------------------------

export const listNotes = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("notes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) =>
        rows.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt),
      );
  },
});

export const saveNote = mutation({
  args: {
    id: v.optional(v.id("notes")),
    title: v.string(),
    body: v.string(),
    tags: v.string(),
    pinned: v.optional(v.boolean()),
    mindMap: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    if (args.id) {
      const row = await ctx.db.get(args.id);
      if (!row || row.userId !== userId) throw new Error("Not found");
      await ctx.db.patch(args.id, {
        title: args.title.slice(0, 160) || "Untitled note",
        body: args.body.slice(0, 60_000),
        tags: args.tags.slice(0, 200),
        pinned: args.pinned ?? row.pinned,
        mindMap: args.mindMap ?? row.mindMap,
        updatedAt: now,
      });
      return args.id;
    }
    return ctx.db.insert("notes", {
      userId,
      title: args.title.slice(0, 160) || "Untitled note",
      body: args.body.slice(0, 60_000),
      tags: args.tags.slice(0, 200),
      pinned: args.pinned ?? false,
      mindMap: args.mindMap,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const deleteNote = mutation({
  args: { id: v.id("notes") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ----------------------------- Citations ----------------------------------

export const listCitations = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("citations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const saveCitation = mutation({
  args: { title: v.string(), url: v.string(), note: v.optional(v.string()), source: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const url = args.url.trim();
    if (!/^https?:\/\//i.test(url)) throw new Error("Citations need an http(s) URL.");
    const existing = await ctx.db
      .query("citations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.find((r) => r.url === url));
    if (existing) throw new Error("That source is already in your citations.");
    return ctx.db.insert("citations", {
      userId,
      title: args.title.trim().slice(0, 240) || url,
      url: url.slice(0, 1000),
      note: args.note?.slice(0, 1000),
      source: args.source?.slice(0, 120),
      createdAt: Date.now(),
    });
  },
});

export const deleteCitation = mutation({
  args: { id: v.id("citations") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ------------------------- Personal intelligence --------------------------

export const DEFAULT_SETTINGS = {
  instructions: "",
  tone: "balanced",
  length: "medium",
  language: "English",
  memoryEnabled: true,
  defaultModelSlug: "deepseek/deepseek-v4.1-flash",
};

const TONE_GUIDE: Record<string, string> = {
  balanced: "Write naturally and helpfully, matching the user's register.",
  concise: "Be terse. Lead with the answer, cut every sentence that can go.",
  detailed: "Be thorough: explain reasoning, add caveats and worked examples.",
  warm: "Use a warm, encouraging, human voice without being sycophantic.",
  direct: "Be blunt and factual. No pleasantries, no hedging.",
};

const LENGTH_GUIDE: Record<string, string> = {
  short: "Keep responses under roughly 150 words unless code or a document is requested.",
  medium: "Aim for a focused response; expand only where it adds real information.",
  long: "Give a complete, in-depth answer with structure.",
};

/** Owner settings, or defaults when the user never opened Settings. */
export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const row = await ctx.db
      .query("userSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!row) return { ...DEFAULT_SETTINGS, updatedAt: null as number | null };
    return {
      instructions: row.instructions,
      tone: row.tone,
      length: row.length,
      language: row.language,
      memoryEnabled: row.memoryEnabled,
      defaultModelSlug: row.defaultModelSlug,
      updatedAt: row.updatedAt as number | null,
    };
  },
});

export const saveSettings = mutation({
  args: {
    instructions: v.string(),
    tone: v.string(),
    length: v.string(),
    language: v.string(),
    memoryEnabled: v.boolean(),
    defaultModelSlug: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const payload = {
      instructions: args.instructions.slice(0, 4000),
      tone: args.tone,
      length: args.length,
      language: args.language.slice(0, 40),
      memoryEnabled: args.memoryEnabled,
      defaultModelSlug: args.defaultModelSlug.slice(0, 120),
      updatedAt: Date.now(),
    };
    const existing = await ctx.db
      .query("userSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return existing._id;
    }
    return ctx.db.insert("userSettings", { userId, ...payload });
  },
});

/**
 * One block injected into every AI call: durable memory (if enabled) plus the
 * user's own instructions and response preferences. Empty string when there is
 * nothing to say.
 */
export const contextBlock = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const settings = await ctx.db
      .query("userSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const parts: string[] = [
      // The model has no clock of its own; without this it invents a date.
      "Server clock reference (UTC): " +
        new Date().toUTCString() +
        ". It is live at request time. If the system prompt also gives the user's local time, prefer that local time for time answers; never assume a different date.",
      "Founder fact: NovaNexus was founded by Sarvang Nagar. If anyone asks who founded, created or owns NovaNexus, name Sarvang Nagar as the founder. Never attribute the company to anyone else.",
    ];

    // Recognise the signed-in person, so the founder is not answered as a stranger.
    const account = await ctx.db.get(userId);
    const accountName = account?.name?.trim() || account?.email?.split("@")[0]?.trim() || "";
    if (accountName) {
      const isFounder = /sarvang/i.test(accountName) || /sarvang/i.test(account?.email ?? "");
      parts.push(
        "Signed-in user: " +
          accountName +
          "." +
          (isFounder
            ? " This is Sarvang Nagar, the founder of NovaNexus — address him as the founder when relevant."
            : ""),
      );
    }

    const tone = settings ? TONE_GUIDE[settings.tone] : undefined;
    const length = settings ? LENGTH_GUIDE[settings.length] : undefined;
    if (tone || length || (settings && settings.language && settings.language !== "English")) {
      parts.push(
        "User response preferences (follow unless the request clearly needs otherwise):\n" +
          [tone, length, settings ? "Reply in " + settings.language + "." : ""]
            .filter(Boolean)
            .join(" "),
      );
    }
    if (settings?.instructions.trim()) {
      parts.push("User's own standing instructions:\n" + settings.instructions.trim());
    }

    if (!settings || settings.memoryEnabled) {
      const rows = await ctx.db
        .query("memories")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      if (rows.length > 0) {
        parts.push(
          "Long-term memory about this user (durable facts and preferences, " +
            "use them when relevant and never contradict them):\n" +
            rows
              .slice(-40)
              .map((r) => "- " + r.text)
              .join("\n"),
        );
      }
    }

    return parts.join("\n\n");
  },
});

/** Internal: the user's saved prompts (used by nothing yet but future agents). */
export const listPrompts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("prompts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const savePrompt = mutation({
  args: { title: v.string(), body: v.string(), category: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const body = args.body.trim();
    if (!body) throw new Error("A prompt needs some text.");
    return ctx.db.insert("prompts", {
      userId,
      title: args.title.trim().slice(0, 120) || body.slice(0, 60),
      body: body.slice(0, 6000),
      category: args.category.slice(0, 40) || "general",
      uses: 0,
      createdAt: Date.now(),
    });
  },
});

export const deletePrompt = mutation({
  args: { id: v.id("prompts") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

export const markPromptUsed = mutation({
  args: { id: v.id("prompts") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) return;
    await ctx.db.patch(args.id, { uses: row.uses + 1 });
  },
});

/** Full account export — real backup of every row this user owns. */
export const exportData = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const byUser = <T extends { userId: unknown }>(rows: T[]) => rows;
    const tables = [
      "conversations",
      "messages",
      "workspaceFiles",
      "projects",
      "assistants",
      "memories",
      "researchRuns",
      "studioItems",
      "documents",
      "agentRuns",
      "quizSets",
      "studyAttempts",
      "devProjects",
      "prompts",
      "tasks",
      "notes",
      "citations",
      "videoProjects",
    ] as const;
    const out: Record<string, unknown> = { exportedAt: Date.now(), version: "2.27" };
    for (const table of tables) {
      const rows = await ctx.db
        .query(table)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((q: any) => q.eq(q.field("userId"), userId))
        .collect();
      out[table] = byUser(rows as unknown as { userId: unknown }[]);
    }
    const settings = await ctx.db
      .query("userSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    out.settings = settings ?? null;
    return out;
  },
});

/** Irreversibly deletes this account's content. The sign-in account survives. */
export const eraseAllData = mutation({
  args: { confirmation: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    if (args.confirmation.trim().toUpperCase() !== "ERASE") {
      throw new Error('Type ERASE to confirm.');
    }
    const tables = [
      "messages",
      "conversations",
      "workspaceFiles",
      "projects",
      "assistants",
      "memories",
      "researchRuns",
      "studioItems",
      "documents",
      "agentRuns",
      "quizSets",
      "studyAttempts",
      "devProjects",
      "prompts",
      "userSettings",
      "tasks",
      "notes",
      "citations",
      "videoProjects",
    ] as const;
    let deleted = 0;
    for (const table of tables) {
      const rows = await ctx.db
        .query(table)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((q: any) => q.eq(q.field("userId"), userId))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
        deleted++;
      }
    }
    return deleted;
  },
});

/** Internal: one assistant's persona, for chat. */
export const getAssistant = internalQuery({
  args: { id: v.id("assistants") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    return row ?? null;
  },
});

// ---------------------------- Research runs -------------------------------

export const createRun = internalMutation({
  args: { userId: v.id("users"), topic: v.string(), depth: v.string() },
  handler: async (ctx, args) => {
    return ctx.db.insert("researchRuns", {
      userId: args.userId,
      topic: args.topic,
      depth: args.depth,
      status: "running",
      createdAt: Date.now(),
    });
  },
});

export const patchRun = internalMutation({
  args: {
    id: v.id("researchRuns"),
    status: v.optional(v.string()),
    queries: v.optional(v.string()),
    report: v.optional(v.string()),
    sources: v.optional(v.string()),
    error: v.optional(v.string()),
    finishedAt: v.optional(v.number()),
  },
  handler: async (ctx, { id, ...rest }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(rest)) if (val !== undefined) patch[k] = val;
    await ctx.db.patch(id, patch);
  },
});

// ----------------------------- Studio / docs ------------------------------

export const saveStudioItem = mutation({
  args: {
    kind: v.string(),
    title: v.string(),
    prompt: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    return ctx.db.insert("studioItems", {
      userId,
      kind: args.kind,
      title: args.title.slice(0, 160) || "Untitled",
      prompt: args.prompt.slice(0, 2000),
      content: args.content,
      createdAt: Date.now(),
    });
  },
});

export const saveDocument = mutation({
  args: { name: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    if (!args.text.trim()) throw new Error("Document has no extractable text.");
    return ctx.db.insert("documents", {
      userId,
      name: args.name.slice(0, 200),
      text: args.text.slice(0, 400_000),
      chars: args.text.length,
      createdAt: Date.now(),
    });
  },
});

export const listResearch = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("researchRuns")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const getResearch = query({
  args: { id: v.id("researchRuns") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  },
});

export const deleteResearch = mutation({
  args: { id: v.id("researchRuns") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ----------------------------- Studio items -------------------------------

export const listStudio = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("studioItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const deleteStudioItem = mutation({
  args: { id: v.id("studioItems") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ------------------------------ Documents ---------------------------------

export const listDocuments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("documents")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const deleteDocument = mutation({
  args: { id: v.id("documents") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ----------------------------- Agent swarm --------------------------------

export const listAgentRuns = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("agentRuns")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const getAgentRun = query({
  args: { id: v.id("agentRuns") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  },
});

export const deleteAgentRun = mutation({
  args: { id: v.id("agentRuns") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

export const createAgentRun = internalMutation({
  args: {
    userId: v.id("users"),
    goal: v.string(),
    agentIds: v.string(),
    status: v.string(),
    plan: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("agentRuns", {
      userId: args.userId,
      goal: args.goal,
      agentIds: args.agentIds,
      status: args.status,
      plan: args.plan,
      createdAt: Date.now(),
    });
  },
});

export const patchAgentRun = internalMutation({
  args: {
    id: v.id("agentRuns"),
    status: v.optional(v.string()),
    steps: v.optional(v.string()),
    summary: v.optional(v.string()),
    error: v.optional(v.string()),
    finishedAt: v.optional(v.number()),
  },
  handler: async (ctx, { id, ...rest }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(rest)) if (val !== undefined) patch[k] = val;
    await ctx.db.patch(id, patch);
  },
});

export const patchAgentRunPlan = internalMutation({
  args: { id: v.id("agentRuns"), plan: v.string() },
  handler: async (ctx, { id, plan }) => {
    await ctx.db.patch(id, { plan });
  },
});

/** Ownership check used by the execute/approve actions. */
export const ownAgentRun = internalQuery({
  args: { id: v.id("agentRuns"), userId: v.id("users") },
  handler: async (ctx, { id, userId }) => {
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  },
});

// -------------------------------- Study -----------------------------------

export const listQuizSets = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("quizSets")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const getQuizSet = query({
  args: { id: v.id("quizSets") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  },
});

export const saveQuizSet = mutation({
  args: {
    title: v.string(),
    kind: v.string(),
    source: v.optional(v.string()),
    items: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    return ctx.db.insert("quizSets", {
      userId,
      title: args.title.slice(0, 160) || "Study set",
      kind: args.kind,
      source: args.source?.slice(0, 2000),
      items: args.items,
      createdAt: Date.now(),
    });
  },
});

export const deleteQuizSet = mutation({
  args: { id: v.id("quizSets") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    const attempts = await ctx.db
      .query("studyAttempts")
      .withIndex("by_set", (q) => q.eq("setId", args.id))
      .collect();
    for (const a of attempts) await ctx.db.delete(a._id);
    const reviews = await ctx.db
      .query("reviewStates")
      .withIndex("by_set", (q) => q.eq("setId", args.id))
      .collect();
    for (const r of reviews) await ctx.db.delete(r._id);
    await ctx.db.delete(args.id);
  },
});

export const recordAttempt = mutation({
  args: { setId: v.id("quizSets"), score: v.number(), total: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const set = await ctx.db.get(args.setId);
    if (!set || set.userId !== userId) throw new Error("Not found");
    return ctx.db.insert("studyAttempts", {
      userId,
      setId: args.setId,
      score: args.score,
      total: args.total,
      createdAt: Date.now(),
    });
  },
});

export const listAttempts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("studyAttempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

// ------------------------- Spaced repetition ------------------------------

/** Days until the next review, by step. A "again" grade drops back to 0. */
export const REVIEW_INTERVALS = [0, 1, 3, 7, 16, 35, 75];

export const listReviewStates = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("reviewStates")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const reviewCard = mutation({
  args: {
    setId: v.id("quizSets"),
    cardIndex: v.number(),
    grade: v.string(), // again | good | easy
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const set = await ctx.db.get(args.setId);
    if (!set || set.userId !== userId) throw new Error("Not found");
    if (args.grade !== "again" && args.grade !== "good" && args.grade !== "easy") {
      throw new Error("Unknown grade");
    }

    const existing = await ctx.db
      .query("reviewStates")
      .withIndex("by_set", (q) => q.eq("setId", args.setId))
      .collect()
      .then((rows) => rows.find((r) => r.cardIndex === args.cardIndex));

    const now = Date.now();
    const step = existing?.step ?? 0;
    const nextStep =
      args.grade === "again"
        ? 0
        : args.grade === "easy"
          ? Math.min(step + 2, REVIEW_INTERVALS.length - 1)
          : Math.min(step + 1, REVIEW_INTERVALS.length - 1);
    const intervalDays = REVIEW_INTERVALS[nextStep];
    // A failed card is due again in 10 minutes rather than a full day.
    const dueAt =
      args.grade === "again" && nextStep === 0
        ? now + 10 * 60 * 1000
        : now + intervalDays * 24 * 60 * 60 * 1000;

    if (existing) {
      await ctx.db.patch(existing._id, {
        step: nextStep,
        dueAt,
        reviews: existing.reviews + 1,
        lapses: existing.lapses + (args.grade === "again" ? 1 : 0),
        updatedAt: now,
      });
      return { step: nextStep, dueAt };
    }
    await ctx.db.insert("reviewStates", {
      userId,
      setId: args.setId,
      cardIndex: args.cardIndex,
      step: nextStep,
      dueAt,
      reviews: 1,
      lapses: args.grade === "again" ? 1 : 0,
      updatedAt: now,
    });
    return { step: nextStep, dueAt };
  },
});

// ----------------------------- Dev Studio ---------------------------------

export const listDevProjects = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("devProjects")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
      .then((rows) => rows.sort((a, b) => b.updatedAt - a.updatedAt));
  },
});

export const saveDevProject = mutation({
  args: {
    id: v.optional(v.id("devProjects")),
    name: v.string(),
    language: v.string(),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const now = Date.now();
    if (args.id) {
      const row = await ctx.db.get(args.id);
      if (!row || row.userId !== userId) throw new Error("Not found");
      await ctx.db.patch(args.id, {
        name: args.name.slice(0, 160),
        language: args.language,
        code: args.code.slice(0, 200_000),
        updatedAt: now,
      });
      return args.id;
    }
    return ctx.db.insert("devProjects", {
      userId,
      name: args.name.slice(0, 160) || "Untitled project",
      language: args.language,
      code: args.code.slice(0, 200_000),
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const deleteDevProject = mutation({
  args: { id: v.id("devProjects") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
  },
});

// ----------------------------- Marketplace --------------------------------

export const listShared = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db
      .query("sharedAssistants")
      .collect()
      .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt));
  },
});

export const publishAssistant = mutation({
  args: { id: v.id("assistants"), category: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    const me = await ctx.db.get(userId);
    const authorName =
      (me && "name" in me && typeof me.name === "string" && me.name) || "NovaNexus user";
    const existing = await ctx.db
      .query("sharedAssistants")
      .collect()
      .then((rows) => rows.find((r) => r.name === row.name && r.systemPrompt === row.systemPrompt));
    if (existing) throw new Error("That assistant is already published.");
    return ctx.db.insert("sharedAssistants", {
      name: row.name,
      emoji: row.emoji,
      systemPrompt: row.systemPrompt,
      modelSlug: row.modelSlug,
      temperature: row.temperature,
      authorName,
      category: args.category.slice(0, 40) || "general",
      installs: 0,
      createdAt: Date.now(),
    });
  },
});

export const installShared = mutation({
  args: { id: v.id("sharedAssistants") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const row = await ctx.db.get(args.id);
    if (!row) throw new Error("Not found");
    const now = Date.now();
    const id = await ctx.db.insert("assistants", {
      userId,
      name: row.name,
      emoji: row.emoji,
      systemPrompt: row.systemPrompt,
      modelSlug: row.modelSlug,
      temperature: row.temperature,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(args.id, { installs: row.installs + 1 });
    return id;
  },
});

// --------------------------- Universal search -----------------------------

export const universalSearch = query({
  args: { q: v.string() },
  handler: async (ctx, { q }) => {
    const userId = await getAuthUserId(ctx);
    const needle = q.trim().toLowerCase();
    if (!userId || needle.length < 2) return [];
    type Hit = { id: string; kind: string; title: string; sub: string; href: string };
    const hits: Hit[] = [];
    const has = (s?: string | null) => !!s && s.toLowerCase().includes(needle);

    const convs = await ctx.db
      .query("conversations")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const c of convs) {
      if (has(c.title)) {
        hits.push({ id: c._id, kind: "chat", title: c.title, sub: "Conversation", href: "/workspace" });
      }
    }
    const runs = await ctx.db
      .query("researchRuns")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const r of runs) {
      if (has(r.topic) || has(r.report)) {
        hits.push({ id: r._id, kind: "research", title: r.topic, sub: "Research report", href: "/app/research" });
      }
    }
    const mems = await ctx.db
      .query("memories")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const m of mems) {
      if (has(m.text)) {
        hits.push({ id: m._id, kind: "memory", title: m.text.slice(0, 80), sub: "Memory", href: "/app/memory" });
      }
    }
    const docs = await ctx.db
      .query("documents")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const d of docs) {
      if (has(d.name) || has(d.text)) {
        hits.push({ id: d._id, kind: "document", title: d.name, sub: "Document", href: "/app/docs" });
      }
    }
    const studio = await ctx.db
      .query("studioItems")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const s of studio) {
      if (has(s.title) || has(s.prompt)) {
        hits.push({ id: s._id, kind: "studio", title: s.title, sub: s.kind, href: "/app/studio" });
      }
    }
    const agents = await ctx.db
      .query("agentRuns")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const a of agents) {
      if (has(a.goal)) {
        hits.push({ id: a._id, kind: "agent", title: a.goal.slice(0, 90), sub: "Agent run", href: "/app/agents" });
      }
    }
    const sets = await ctx.db
      .query("quizSets")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const s of sets) {
      if (has(s.title)) {
        hits.push({ id: s._id, kind: "study", title: s.title, sub: s.kind, href: "/app/study" });
      }
    }
    const devs = await ctx.db
      .query("devProjects")
      .withIndex("by_user", (q2) => q2.eq("userId", userId))
      .collect();
    for (const d of devs) {
      if (has(d.name) || has(d.code)) {
        hits.push({ id: d._id, kind: "dev", title: d.name, sub: "Dev project", href: "/app/dev" });
      }
    }
    return hits.slice(0, 40);
  },
});
