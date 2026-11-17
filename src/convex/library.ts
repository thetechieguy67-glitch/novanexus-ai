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
