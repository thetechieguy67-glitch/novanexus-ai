import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// ---------------------------------------------------------------------------
// Internal mutations/queries used by the chat & media actions.
// Must live in a non-Node file because Convex only allows actions in
// "use node" modules.
// ---------------------------------------------------------------------------

export const insertMessage = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    role: v.union(v.literal("user"), v.literal("assistant"), v.literal("system")),
    content: v.string(),
    pending: v.optional(v.boolean()),
    capability: v.optional(v.string()),
    modelSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    return ctx.db.insert("messages", {
      conversationId: args.conversationId,
      userId,
      role: dupesafe(args.role),
      content: args.content,
      pending: args.pending,
      capability: args.capability,
      modelSlug: args.modelSlug,
    });
  },
});

function dupesafe(role: "user" | "assistant" | "system") {
  return role;
}

export const finalizeMessage = internalMutation({
  args: {
    pendingId: v.id("messages"),
    content: v.string(),
    isError: v.optional(v.boolean()),
    artifactName: v.optional(v.string()),
    artifactLanguage: v.optional(v.string()),
    modelSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.pendingId, {
      content: args.content,
      pending: false,
      isError: args.isError,
      artifactName: args.artifactName,
      artifactLanguage: artifactsafe(args.artifactLanguage),
      ...(args.modelSlug ? { modelSlug: args.modelSlug } : {}),
    });
  },
});

function artifactsafe(lang?: string) {
  return lang;
}

export const touchConversation = internalMutation({
  args: {
    id: v.id("conversations"),
    title: v.optional(v.string()),
    modelSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const patch: { updatedAt: number; title?: string; modelSlug?: string } = {
      updatedAt: Date.now(),
    };
    if (args.title) patch.title = args.title;
    if (args.modelSlug) patch.modelSlug = args.modelSlug;
    await ctx.db.patch(args.id, patch);
  },
});

export const saveGeneratedFile = internalMutation({
  args: {
    name: v.string(),
    content: v.string(),
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const existing = await ctx.db
      .query("workspaceFiles")
      .withIndex("by_user_name", (q) => q.eq("userId", userId).eq("name", args.name))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        content: args.content,
        conversationId: args.conversationId,
        updatedAt: Date.now(),
      });
      return existing._id;
    }
    return ctx.db.insert("workspaceFiles", {
      userId,
      name: args.name,
      content: args.content,
      language: guessLanguage(args.name),
      conversationId: args.conversationId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export function guessLanguage(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx",
    py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
    json: "json", md: "markdown", css: "css", html: "html",
    yml: "yaml", yaml: "yaml", sh: "bash", sql: "sql", txt: "text",
  };
  return map[ext] ?? "text";
}

export const resendUserMessage = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    userMessageId: v.id("messages"),
  },
  handler: async (ctx, { conversationId, userMessageId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(conversationId);
    if (!conv || conv.userId !== userId) throw new Error("Conversation not found");
    const msg = await ctx.db.get(userMessageId);
    if (!msg || msg.conversationId !== conversationId)
      throw new Error("Message not found");
    if (msg.role !== "user") throw new Error("Not a user message");

    // Delete everything strictly AFTER the user message, and the message itself.
    const msgs = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    const cutoff = msg._creationTime;
    for (const m of msgs) {
      if (m._creationTime > cutoff) await ctx.db.delete(m._id);
    }
    await ctx.db.delete(userMessageId);

    await ctx.db.patch(conversationId, { updatedAt: Date.now() });
    return { content: msg.content };
  },
});

export const listAllMessages = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    return ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
  },
});

export const getConversation = internalQuery({
  args: { id: v.id("conversations") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});
