import { getAuthUserId } from "@convex-dev/auth/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";

const MAX_CONTENT = 60_000; // characters per file
// Generated images are stored as data URLs and need far more room.
const MAX_IMAGE_CHARS = 950_000;

export const list = query({
  args: { conversationId: v.optional(v.id("conversations")) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    if (args.conversationId) {
      return ctx.db
        .query("workspaceFiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .filter((q) => q.eq(q.field("conversationId"), args.conversationId))
        .collect();
    }
    return ctx.db
      .query("workspaceFiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

function extToLanguage(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript", tsx: "typescript", js: "javascript", jsx: "javascript",
    py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
    json: "json", md: "markdown", css: "css", scss: "scss", html: "html",
    yml: "yaml", yaml: "yaml", sh: "bash", sql: "sql", csv: "csv",
    env: "bash", txt: "text",
  };
  return map[ext] ?? "text";
}

export const upsert = mutation({
  args: {
    id: v.optional(v.id("workspaceFiles")),
    name: v.string(),
    content: v.string(),
    language: v.optional(v.string()),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    if (!args.name.trim()) throw new Error("File name is required");
    const cap = args.content.startsWith("data:image") ? MAX_IMAGE_CHARS : MAX_CONTENT;
    const content = args.content.slice(0, cap);
    const language = args.language ?? extToLanguage(args.name);

    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing || existing.userId !== userId)
        throw new Error("File not found");
      await ctx.db.patch(args.id, {
        name: args.name.trim(),
        content,
        language,
        updatedAt: Date.now(),
      });
      return args.id;
    }

    // Upsert by name for AI-saved files
    const byName = await ctx.db
      .query("workspaceFiles")
      .withIndex("by_user_name", (q) => q.eq("userId", userId).eq("name", args.name.trim()))
      .unique();
    if (byName) {
      await ctx.db.patch(byName._id, {
        content,
        language,
        conversationId: args.conversationId ?? byName.conversationId,
        updatedAt: Date.now(),
      });
      return byName._id;
    }

    return ctx.db.insert("workspaceFiles", {
      userId,
      name: args.name.trim(),
      content,
      language,
      conversationId: args.conversationId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("workspaceFiles") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const file = await ctx.db.get(args.id);
    if (!file || file.userId !== userId) throw new Error("File not found");
    await ctx.db.delete(args.id);
  },
});

export type WorkspaceFileDoc = Doc<"workspaceFiles">;
export type { Id };
