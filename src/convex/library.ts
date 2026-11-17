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
