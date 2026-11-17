"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { AGENTS, getAgent, modelForStep } from "../lib/agents";

// ---------------------------------------------------------------------------
// Nexus Agent Swarm.
//
// Two-step contract, on purpose: `plan` produces a reviewable plan and stops;
// nothing executes until the user calls `execute`. That approval gate is real
// (the run row sits in `awaiting_approval` and execute refuses otherwise).
//
// Execution is genuine multi-agent collaboration: each step is a separate model
// call with that specialist's persona, and every earlier step's output is passed
// forward as context, so later agents build on earlier work instead of guessing.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const REQUESTY_URL = "https://router.requesty.ai/v1/chat/completions";
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const NIM_PREFIX = "nim/";

interface Msg {
  role: string;
  content: string;
}

async function chat(
  modelSlug: string,
  messages: Msg[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const maxTokens = opts.maxTokens ?? 1800;
  const temperature = opts.temperature ?? 0.4;

  if (modelSlug.startsWith(NIM_PREFIX)) {
    const key = process.env.NVIDIA_API_KEY ?? process.env.NVIDA_API_KEY;
    if (!key) throw new Error("NVIDIA key missing.");
    const res = await fetch(NVIDIA_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: modelSlug.slice(NIM_PREFIX.length),
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
    });
    const data = (await res.json().catch(() => null)) as
      | { choices?: { message?: { content?: string } }[] }
      | null;
    const c = data?.choices?.[0]?.message?.content;
    if (!res.ok || !c) throw new Error("NVIDIA request failed (" + res.status + ")");
    return c;
  }

  const orKey = process.env.OPENROUTER_API_KEY;
  if (orKey) {
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + orKey,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://novanexus.ai",
          "X-Title": "NovaNexus Agents",
        },
        body: JSON.stringify({ model: modelSlug, messages, max_tokens: maxTokens, temperature }),
      });
      const data = (await res.json().catch(() => null)) as
        | { choices?: { message?: { content?: string } }[]; error?: { message?: string } }
        | null;
      const c = data?.choices?.[0]?.message?.content;
      if (res.ok && c) return c;
    } catch {
      /* relay */
    }
  }
  const rqKey = process.env.REQUESTY_API_KEY;
  if (rqKey) {
    const res = await fetch(REQUESTY_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + rqKey, "Content-Type": "application/json" },
      body: JSON.stringify({ model: modelSlug, messages, max_tokens: maxTokens, temperature }),
    });
    const data = (await res.json().catch(() => null)) as
      | { choices?: { message?: { content?: string } }[] }
      | null;
    const c = data?.choices?.[0]?.message?.content;
    if (res.ok && c) return c;
  }
  throw new Error("No model provider could complete the request.");
}

/**
 * A step must never kill a run on a single provider hiccup: if the agent's
 * preferred model fails (quota, empty completion, timeout), retry once on the
 * general-purpose model before giving up.
 */
async function chatSafe(
  modelSlug: string,
  messages: Msg[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  try {
    return await chat(modelSlug, messages, opts);
  } catch (err) {
    const fallback = "deepseek/deepseek-v4.1-flash";
    if (modelSlug === fallback) throw err;
    try {
      return await chat(fallback, messages, opts);
    } catch {
      throw err;
    }
  }
}

interface PlanStep {
  agentId: string;
  title: string;
  instruction: string;
}

interface ExecutedStep extends PlanStep {
  agentName: string;
  emoji: string;
  output: string;
  status: "done" | "error";
}

function parsePlan(raw: string, allowed: string[]): PlanStep[] | null {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as unknown;
    if (!Array.isArray(parsed)) return null;
    const steps: PlanStep[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const agentId = typeof o.agentId === "string" ? o.agentId : "";
      if (!allowed.includes(agentId)) continue;
      const title = typeof o.title === "string" ? o.title.slice(0, 140) : "Step";
      const instruction =
        typeof o.instruction === "string" ? o.instruction.slice(0, 1200) : title;
      steps.push({ agentId, title, instruction });
      if (steps.length >= 6) break;
    }
    return steps.length > 0 ? steps : null;
  } catch {
    return null;
  }
}

export const plan = action({
  args: {
    goal: v.string(),
    agentIds: v.array(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"agentRuns">> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const goal = args.goal.trim();
    if (!goal) throw new Error("Describe the goal for the swarm.");
    const allowed = args.agentIds.filter((id) => !!getAgent(id));
    const roster = (allowed.length > 0 ? allowed : AGENTS.map((a) => a.id)).slice(0, 6);

    const runId = await ctx.runMutation(internal.library.createAgentRun, {
      userId,
      goal: goal.slice(0, 1200),
      agentIds: JSON.stringify(roster),
      status: "planning",
    });

    const memory = await ctx.runQuery(internal.library.contextBlock, { userId }).catch(() => "");
    const team = roster
      .map((id) => {
        const a = getAgent(id)!;
        return `- ${a.id} (${a.name}) — ${a.role}: ${a.blurb}`;
      })
      .join("\n");

    const plannerSystem = [
      "You are the NovaNexus swarm planner.",
      "Given a goal and a team roster, break the work into 2 to 6 sequential steps and assign each to the best agent id from the roster.",
      "Reply with ONLY a JSON array. Each element: {\"agentId\":\"...\",\"title\":\"<=8 words\",\"instruction\":\"precise instruction for that agent\"}.",
      "Steps must build on each other and cover the whole goal. Do not add steps that need agents outside the roster.",
      memory ? "\n" + memory : "",
    ].join("\n");

    let steps: PlanStep[] | null = null;
    try {
      const raw = await chat(
        modelForStep("project"),
        [
          { role: "system", content: plannerSystem },
          { role: "user", content: "TEAM:\n" + team + "\n\nGOAL:\n" + goal },
        ],
        { maxTokens: 900, temperature: 0.3 },
      );
      steps = parsePlan(raw, roster);
    } catch {
      steps = null;
    }

    // Deterministic fallback plan: still a real plan, just not model-authored.
    if (!steps) {
      steps = roster.slice(0, 4).map((id, i) => {
        const a = getAgent(id)!;
        return {
          agentId: id,
          title: i === 0 ? "Frame the problem" : i === 1 ? "Do the core work" : i === 2 ? "Refine output" : "Assemble deliverable",
          instruction:
            "Contribute your specialty to the goal: " + goal + ". Build on everything produced before you.",
        };
      });
    }

    await ctx.runMutation(internal.library.patchAgentRun, {
      id: runId,
      status: "awaiting_approval",
    });
    // Store the plan via a second patch (kept separate so the UI can show progress).
    await ctx.runMutation(internal.library.patchAgentRunPlan, { id: runId, plan: JSON.stringify(steps) });
    return runId;
  },
});

export const execute = action({
  args: { runId: v.id("agentRuns") },
  handler: async (ctx, { runId }): Promise<void> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    const run = await ctx.runQuery(internal.library.ownAgentRun, { id: runId, userId });
    if (!run) throw new Error("Run not found");
    if (run.status !== "awaiting_approval") {
      throw new Error("This run is not awaiting approval.");
    }
    if (!run.plan) throw new Error("This run has no plan.");
    const steps = JSON.parse(run.plan) as PlanStep[];

    await ctx.runMutation(internal.library.patchAgentRun, { id: runId, status: "running" });

    const memory = await ctx.runQuery(internal.library.contextBlock, { userId }).catch(() => "");
    const executed: ExecutedStep[] = [];
    const transcript: string[] = [];

    try {
      for (const step of steps) {
        const agent = getAgent(step.agentId) ?? AGENTS[0];
        const prior =
          executed.length === 0
            ? "(You are first; no prior output.)"
            : executed
                .map((e) => `### ${e.agentName} — ${e.title}\n${e.output.slice(0, 2500)}`)
                .join("\n\n");

        const output = await chatSafe(
          modelForStep(agent.id),
          [
            {
              role: "system",
              content:
                agent.systemPrompt +
                "\n\nYou are one agent in a collaborating swarm. Work only on your assigned step, " +
                "use the prior work as established context, and deliver a concrete artifact — not a plan to make one." +
                (memory ? "\n\n" + memory : ""),
            },
            {
              role: "user",
              content:
                "SWARM GOAL:\n" +
                run.goal +
                "\n\nPRIOR WORK:\n" +
                prior +
                "\n\nYOUR STEP (" +
                step.title +
                "):\n" +
                step.instruction,
            },
          ],
          { maxTokens: 2200, temperature: 0.6 },
        );

        executed.push({ ...step, agentName: agent.name, emoji: agent.emoji, output, status: "done" });
        transcript.push(`${agent.name}: ${step.title}`);
        await ctx.runMutation(internal.library.patchAgentRun, {
          id: runId,
          steps: JSON.stringify(executed),
        });
      }

      // Synthesis by the Project Manager merges everything into one deliverable.
      const merged = await chat(
        modelForStep("project", true),
        [
          {
            role: "system",
            content:
              "You are the Project Manager. Merge the swarm's work into ONE coherent deliverable for the user. " +
              "Do not restate the process. Keep every concrete asset (copy, code, steps) intact, remove duplication, " +
              "and use clear Markdown sections. End with '### Next actions' containing at most 3 items." +
              (memory ? "\n\n" + memory : ""),
          },
          {
            role: "user",
            content:
              "GOAL:\n" +
              run.goal +
              "\n\nAGENT OUTPUT:\n" +
              executed.map((e) => `## ${e.emoji} ${e.agentName} — ${e.title}\n${e.output}`).join("\n\n"),
          },
        ],
        { maxTokens: 3000, temperature: 0.4 },
      );

      await ctx.runMutation(internal.library.patchAgentRun, {
        id: runId,
        status: "done",
        steps: JSON.stringify(executed),
        summary: merged,
        finishedAt: Date.now(),
      });
    } catch (err) {
      await ctx.runMutation(internal.library.patchAgentRun, {
        id: runId,
        status: "error",
        steps: JSON.stringify(executed),
        error: err instanceof Error ? err.message : String(err),
        finishedAt: Date.now(),
      });
    }
  },
});
