import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";

// default user roles. can add / remove based on the project as needed
export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  MEMBER: "member",
} as const;

export const roleValidator = v.union(
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.USER),
  v.literal(ROLES.MEMBER),
);
export type Role = Infer<typeof roleValidator>;

const schema = defineSchema(
  {
    // default auth tables using convex auth.
    ...authTables, // do not remove or modify

    // the users table is the default users table that is brought in by the authTables
    users: defineTable({
      name: v.optional(v.string()), // name of the user. do not remove
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove
    }).index("email", ["email"]), // index for the email. do not remove or modify

    // NovaNexus workspace tables

    conversations: defineTable({
      userId: v.id("users"),
      title: v.string(),
      modelSlug: v.optional(v.string()),
      pinned: v.optional(v.boolean()),
      createdAt: v.optional(v.number()),
      updatedAt: v.optional(v.number()),
    })
      .index("by_user", ["userId"]),

    messages: defineTable({
      conversationId: v.id("conversations"),
      userId: v.id("users"),
      role: v.union(v.literal("user"), v.literal("assistant"), v.literal("system")),
      content: v.string(), // markdown text (or a JSON string for structured artifacts)
      modelSlug: v.optional(v.string()),
      capability: v.optional(v.string()), // text | code | image | video | audio | files
      artifactName: v.optional(v.string()), // filename / title when the reply is an artifact
      artifactLanguage: v.optional(v.string()),
      isError: v.optional(v.boolean()),
      pending: v.optional(v.boolean()), // streaming/working placeholder
      feedback: v.optional(v.union(v.literal("up"), v.literal("down"))), // 👍/👎 on assistant replies
      seq: v.optional(v.number()), // ordering within conversation
    })
      .index("by_conversation", ["conversationId"])
      .index("by_user", ["userId"]),

    workspaceFiles: defineTable({
      userId: v.id("users"),
      conversationId: v.optional(v.id("conversations")),
      name: v.string(),
      content: v.string(),
      language: v.optional(v.string()),
      createdAt: v.number(),
      updatedAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_user_name", ["userId", "name"]),

    // ---- NovaNexus OS: projects, assistants, memory, research, studio ----

    projects: defineTable({
      userId: v.id("users"),
      name: v.string(),
      emoji: v.optional(v.string()),
      description: v.optional(v.string()),
      color: v.optional(v.string()),
      createdAt: v.number(),
      updatedAt: v.number(),
    }).index("by_user", ["userId"]),

    // Custom AI assistants: a saved persona + model that can be used in chat.
    assistants: defineTable({
      userId: v.id("users"),
      name: v.string(),
      emoji: v.string(),
      systemPrompt: v.string(),
      modelSlug: v.string(),
      temperature: v.number(),
      createdAt: v.number(),
      updatedAt: v.number(),
    }).index("by_user", ["userId"]),

    // Long-term memory: durable facts injected into every chat/agent prompt.
    memories: defineTable({
      userId: v.id("users"),
      text: v.string(),
      kind: v.optional(v.string()), // profile | preference | fact | project
      createdAt: v.number(),
    }).index("by_user", ["userId"]),

    // Deep-research runs with the sources that were actually fetched.
    researchRuns: defineTable({
      userId: v.id("users"),
      topic: v.string(),
      depth: v.string(), // quick | standard | deep
      status: v.string(), // running | done | error
      queries: v.optional(v.string()), // JSON string array
      report: v.optional(v.string()),
      sources: v.optional(v.string()), // JSON string array of {title,url,snippet}
      error: v.optional(v.string()),
      createdAt: v.number(),
      finishedAt: v.optional(v.number()),
    }).index("by_user", ["userId"]),

    // Studio output: images, designs, decks, generated sites.
    studioItems: defineTable({
      userId: v.id("users"),
      kind: v.string(), // image | design | deck | site
      title: v.string(),
      prompt: v.string(),
      content: v.string(),
      createdAt: v.number(),
    }).index("by_user", ["userId"]),

    // Document intelligence: extracted text kept so you can re-ask later.
    documents: defineTable({
      userId: v.id("users"),
      name: v.string(),
      text: v.string(),
      chars: v.number(),
      createdAt: v.number(),
    }).index("by_user", ["userId"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
