import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "./_generated/server";
import { v } from "convex/values";

// ---------------------------------------------------------------------------
// Workspace insights: usage stats + global search across chats and messages.
// ---------------------------------------------------------------------------

export const stats = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId)
      return {
        conversations: 0,
        messages: 0,
        userMessages: 0,
        files: 0,
        pinned: 0,
        bytesStored: 0,
        topModels: [] as { model: string; uses: number }[],
      };

    const convs = await ctx.db
      .query("conversations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const msgs = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const files = await ctx.db
      .query("workspaceFiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const modelCounts = new Map<string, number>();
    for (const m of msgs) {
      if (m.role === "assistant" && m.modelSlug && !m.pending && !m.isError) {
        modelCounts.set(m.modelSlug, (modelCounts.get(m.modelSlug) ?? 0) + 1);
      }
    }
    const topModels = [...modelCounts.entries()]
      .map(([model, uses]) => ({ model, uses }))
      .sort((a, b) => b.uses - a.uses)
      .slice(0, 5);

    return {
      conversations: convs.length,
      messages: msgs.length,
      userMessages: msgs.filter((m) => m.role === "user").length,
      files: files.length,
      pinned: convs.filter((c) => c.pinned).length,
      bytesStored: files.reduce((sum, f) => sum + f.content.length, 0),
      topModels,
    };
  },
});

export const globalSearch = query({
  args: { q: v.string() },
  handler: async (ctx, { q }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { chats: [], messages: [] };
    const needle = q.trim().toLowerCase();
    if (!needle) return { chats: [], messages: [] };

    const convs = await ctx.db
      .query("conversations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const titleHits = convs
      .filter((c) => c.title.toLowerCase().includes(needle))
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, 6)
      .map((c) => ({ id: c._id, title: c.title }));

    // Only search messages of conversations whose title did NOT already match,
    // to keep results fresh and varied.
    const titleHitIds = new Set(titleHits.map((t) => t.id));
    const searchTargets = convs.filter((c) => !titleHitIds.has(c._id));

    const messageHits: { conversationId: typeof convs[number]["_id"]; title: string; snippet: string }[] = [];
    for (const conv of searchTargets) {
      const msgs = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (m) => m.eq("conversationId", conv._id))
        .collect();
      for (const m of msgs) {
        const idx = m.content.toLowerCase().indexOf(needle);
        if (idx === -1) continue;
        const start = Math.max(0, idx - 40);
        const snippet =
          (start > 0 ? "…" : "") +
          m.content.slice(start, idx + needle.length + 60).replace(/\s+/g, " ").trim() +
          (idx + needle.length + 60 < m.content.length ? "…" : "");
        messageHits.push({
          conversationId: conv._id,
          title: conv.title,
          snippet,
        });
        break; // one hit per conversation keeps the list scannable
      }
      if (messageHits.length >= 8) break;
    }

    return { chats: titleHits, messages: messageHits };
  },
});
