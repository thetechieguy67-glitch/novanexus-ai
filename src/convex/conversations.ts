import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const all = await ctx.db
      .query("conversations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return all
      .filter((c) => !!c.pinned)
      .concat(all.filter((c) => !c.pinned))
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  },
});

export const get = query({
  args: { id: v.id("conversations") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const conv = await ctx.db.get(id);
    if (!conv || conv.userId !== userId) return null;
    return conv;
  },
});

export const create = mutation({
  args: { title: v.optional(v.string()), modelSlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const now = Date.now();
    return ctx.db.insert("conversations", {
      userId,
      title: args.title ?? "New chat",
      modelSlug: args.modelSlug,
      pinned: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const touch = mutation({
  args: { id: v.id("conversations"), title: v.optional(v.string()), modelSlug: v.optional(v.string()) },
  handler: async (ctx, { id, title, modelSlug }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(id);
    if (!conv || conv.userId !== userId) throw new Error("Not found");
    const patch: { updatedAt: number; title?: string; modelSlug?: string } = { updatedAt: Date.now() };
    if (title) patch.title = title;
    if (modelSlug) patch.modelSlug = modelSlug;
    await ctx.db.patch(id, patch);
  },
});

export const togglePin = mutation({
  args: { id: v.id("conversations") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(id);
    if (!conv || conv.userId !== userId) throw new Error("Not found");
    await ctx.db.patch(id, { pinned: !conv.pinned });
  },
});

export const rename = mutation({
  args: { id: v.id("conversations"), title: v.string() },
  handler: async (ctx, { id, title }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(id);
    if (!conv || conv.userId !== userId) throw new Error("Not found");
    await ctx.db.patch(id, { title: title.trim() || "Untitled" });
  },
});

export const remove = mutation({
  args: { id: v.id("conversations") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(id);
    if (!conv || conv.userId !== userId) throw new Error("Not found");
    const msgs = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", id))
      .collect();
    for (const m of msgs) await ctx.db.delete(m._id);
    await ctx.db.delete(id);
  },
});
