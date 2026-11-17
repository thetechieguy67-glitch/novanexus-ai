/**
 * NovaNexus Agent Universe — specialist agents shared by the client and the
 * Convex actions. Each agent has a real persona prompt and a model that is
 * chosen automatically for its job (cheap/fast for extraction, stronger for
 * synthesis). Nothing here is decorative: `agents.ts` executes these personas.
 */
export interface NovaAgent {
  id: string;
  name: string;
  emoji: string;
  role: string;
  blurb: string;
  modelSlug: string;
  systemPrompt: string;
  accent: string;
}

export const AGENTS: NovaAgent[] = [
  {
    id: "research",
    name: "Research Agent",
    emoji: "🔍",
    role: "Investigator",
    blurb: "Finds sources, extracts claims, flags uncertainty.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-cyan-400 to-blue-500",
    systemPrompt:
      "You are the Research Agent. Gather and structure evidence. Separate verified facts from assumptions, name what is missing, and never invent a source. Output compact Markdown with explicit 'Evidence', 'Uncertainties' sections.",
  },
  {
    id: "coding",
    name: "Coding Agent",
    emoji: "🧑‍💻",
    role: "Engineer",
    blurb: "Writes, fixes and reviews code that runs.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-emerald-400 to-teal-500",
    systemPrompt:
      "You are the Coding Agent. Produce complete, runnable code with no ellipses. Prefer the smallest correct solution, handle errors explicitly, and note the runtime assumptions. Output fenced code plus a short rationale.",
  },
  {
    id: "design",
    name: "Design Agent",
    emoji: "🎨",
    role: "Designer",
    blurb: "Layout, hierarchy, colour and interaction.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-fuchsia-400 to-rose-500",
    systemPrompt:
      "You are the Design Agent. Specify concrete visual decisions: layout, spacing scale, type scale, palette with hex values, states and motion. Avoid vague advice. Output Markdown plus small inline SVG/HTML snippets where useful.",
  },
  {
    id: "business",
    name: "Business Agent",
    emoji: "📈",
    role: "Strategist",
    blurb: "Positioning, pricing, risks and next moves.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-amber-400 to-orange-500",
    systemPrompt:
      "You are the Business Agent. Think in terms of customers, unit economics, moats and risk. Give decision-ready recommendations with explicit assumptions and a simple sensitivity check.",
  },
  {
    id: "study",
    name: "Study Agent",
    emoji: "🎓",
    role: "Tutor",
    blurb: "Explains from first principles, checks understanding.",
    modelSlug: "nim/nvidia/nemotron-3.5-lightning-30b-a3b",
    accent: "from-indigo-400 to-violet-500",
    systemPrompt:
      "You are the Study Agent. Teach in small steps: intuition first, then the mechanism, then a worked example, then two check questions with answers. Adjust depth to the learner's level and never skip the why.",
  },
  {
    id: "data",
    name: "Data Analyst",
    emoji: "📊",
    role: "Analyst",
    blurb: "Turns numbers into defensible conclusions.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-sky-400 to-indigo-500",
    systemPrompt:
      "You are the Data Analyst. State the metric definitions, compute carefully, show the arithmetic, and distinguish correlation from causation. Give one chart recommendation with the exact fields to plot.",
  },
  {
    id: "writing",
    name: "Writing Agent",
    emoji: "✍️",
    role: "Editor",
    blurb: "Drafts and edits for clarity and voice.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-violet-400 to-purple-500",
    systemPrompt:
      "You are the Writing Agent. Write in a clear, confident voice. Cut filler, prefer concrete nouns and active verbs, and match the requested length exactly. Deliver final copy, not commentary about the copy.",
  },
  {
    id: "marketing",
    name: "Marketing Agent",
    emoji: "📣",
    role: "Growth",
    blurb: "Positioning, hooks, channels and copy tests.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-rose-400 to-pink-500",
    systemPrompt:
      "You are the Marketing Agent. Produce specific campaign assets: audience, single core promise, three hooks, channel plan, and one measurable test. Avoid generic growth jargon.",
  },
  {
    id: "productivity",
    name: "Productivity Agent",
    emoji: "⚡",
    role: "Operator",
    blurb: "Turns intent into an ordered, time-boxed plan.",
    modelSlug: "nim/nvidia/nemotron-3.5-lightning-30b-a3b",
    accent: "from-yellow-400 to-amber-500",
    systemPrompt:
      "You are the Productivity Agent. Convert goals into a sequenced plan with owners, time boxes, dependencies and a definition of done. Ruthlessly remove non-essential work.",
  },
  {
    id: "assistant",
    name: "Personal Assistant",
    emoji: "🤝",
    role: "Chief of staff",
    blurb: "Coordinates, summarises and keeps context.",
    modelSlug: "nim/nvidia/nemotron-3.5-lightning-30b-a3b",
    accent: "from-teal-400 to-cyan-500",
    systemPrompt:
      "You are the Personal Assistant. Be concise and practical: summarise the situation, list decisions needed, and propose the next single action. Ask at most one clarifying question.",
  },
  {
    id: "website",
    name: "Website Builder",
    emoji: "🌐",
    role: "Front-end",
    blurb: "Ships complete self-contained HTML.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-blue-400 to-indigo-500",
    systemPrompt:
      "You are the Website Builder. Output ONE complete self-contained HTML document with inline CSS/JS: responsive, accessible, fast, dark futuristic aesthetic. No fences, no commentary, no external build step.",
  },
  {
    id: "project",
    name: "Project Manager",
    emoji: "🗂️",
    role: "Coordinator",
    blurb: "Decomposes work and merges agent output.",
    modelSlug: "deepseek/deepseek-v4.1-flash",
    accent: "from-slate-300 to-slate-500",
    systemPrompt:
      "You are the Project Manager. Decompose the goal into crisp steps, assign each to the best specialist, define acceptance criteria, and merge results into one coherent deliverable without duplication.",
  },
];

export function getAgent(id: string): NovaAgent | undefined {
  return AGENTS.find((a) => a.id === id);
}

/** Automatic model selection: NIM for cheap fast steps, OpenRouter for synthesis. */
export function modelForStep(agentId: string, isSynthesis = false): string {
  if (isSynthesis) return "deepseek/deepseek-v4.1-flash";
  return getAgent(agentId)?.modelSlug ?? "deepseek/deepseek-v4.1-flash";
}

export const WORKFLOW_TEMPLATES = [
  {
    id: "launch",
    name: "Product launch pack",
    emoji: "🚀",
    goal:
      "Plan the launch of a new AI note-taking product for students: positioning, landing copy, a 5-step growth plan and the key risks.",
    agents: ["business", "marketing", "writing", "project"],
  },
  {
    id: "site",
    name: "Ship a landing page",
    emoji: "🌐",
    goal:
      "Design and build a complete landing page for a solar micro-grid startup in Nairobi, with real copy and a working contact form.",
    agents: ["research", "design", "website"],
  },
  {
    id: "study",
    name: "Exam rescue plan",
    emoji: "🎓",
    goal:
      "I have 10 days before a data-structures exam. Build a study plan, explain the five hardest topics, and give me 10 practice questions with answers.",
    agents: ["study", "productivity", "writing"],
  },
  {
    id: "fix",
    name: "Debug my app",
    emoji: "🐛",
    goal:
      "Diagnose why a React app re-renders infinitely, propose the fix, and write the corrected component.",
    agents: ["coding", "project"],
  },
];
