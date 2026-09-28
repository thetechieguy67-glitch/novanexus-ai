import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const conv = await ctx.db.get(conversationId);
    if (!conv || conv.userId !== userId) return [];
    const msgs = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    return msgs.sort((a, b) => a._creationTime - b._creationTime);
  },
});

export const setFeedback = mutation({
  args: {
    id: v.id("messages"),
    feedback: v.union(v.literal("up"), v.literal("down"), v.literal("none")),
  },
  handler: async (ctx, { id, feedback }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const msg = await ctx.db.get(id);
    if (!msg || msg.userId !== userId) throw new Error("Message not found");
    await ctx.db.patch(id, {
      feedback: feedback === "none" ? undefined : feedback,
    });
  },
});

export const truncateAfter = mutation({
  args: { conversationId: v.id("conversations"), afterId: v.id("messages") },
  handler: async (ctx, { conversationId, afterId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(conversationId);
    if (!conv || conv.userId !== userId) throw new Error("Conversation not found");
    const anchor = await ctx.db.get(afterId);
    if (!anchor || anchor.conversationId !== conversationId)
      throw new Error("Message not found");
    const msgs = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    const cutoff = anchor._creationTime;
    for (const m of msgs) {
      if (m._creationTime > cutoff) await ctx.db.delete(m._id);
    }
  },
});

export const resendOnly = mutation({
  args: { conversationId: v.id("conversations"), messageId: v.id("messages") },
  handler: async (ctx, { conversationId, messageId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const conv = await ctx.db.get(conversationId);
    if (!conv || conv.userId !== userId) throw new Error("Conversation not found");
    const msg = await ctx.db.get(messageId);
    if (!msg || msg.conversationId !== conversationId)
      throw new Error("Message not found");
    if (msg.role !== "user") throw new Error("Can only resend user messages");
    const content = msg.content;
    await ctx.db.delete(messageId);
    const now = Date.now();
    return { content, conversationUpdatedAt: now };
  },
});
