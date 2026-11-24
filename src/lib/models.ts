// ---------------------------------------------------------------------------
// NovaNexus V2.26 - OpenRouter model catalog (auto-generated)
// Every slug in this file was verified against GET /api/v1/models.
// ---------------------------------------------------------------------------

export type ModelCapability =
  | "text"
  | "code"
  | "web"
  | "reasoning"
  | "vision"
  | "image"
  | "video"
  | "audio"
  | "files";

export interface NovaModel {
  slug: string;
  name: string;
  vendor: string;
  task: string;
  capabilities: ModelCapability[];
  contextK?: number;
  maxTokens?: number;
  temperature?: number;
  featured?: boolean;
  free?: boolean;
  /** Backend that serves this slug. Defaults to OpenRouter. */
  provider?: "nvidia";
}

const M = (
  slug: string,
  name: string,
  vendor: string,
  task: string,
  capabilities: ModelCapability[],
  extra: Partial<NovaModel> = {},
): NovaModel => ({ slug, name, vendor, task, capabilities, ...extra });

export const MODEL_CATALOG: NovaModel[] = [
  // --- Anthropic ---
  M("anthropic/claude-5-fable", "Claude Fable 5", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.8-opus", "Claude Opus 4.8", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.7-opus", "Claude Opus 4.7", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.6-sonnet", "Claude Sonnet 4.6", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.6-opus", "Claude Opus 4.6", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.5-opus", "Claude Opus 4.5", "Anthropic", "text", ["text"], {contextK: 200}),
  M("anthropic/claude-4.5-haiku", "Claude Haiku 4.5", "Anthropic", "text", ["text"], {contextK: 200}),
  M("anthropic/claude-4.5-sonnet", "Claude Sonnet 4.5", "Anthropic", "text", ["text"], {contextK: 1000}),
  M("anthropic/claude-4.1-opus", "Claude Opus 4.1", "Anthropic", "text", ["text"], {contextK: 200}),
  // --- CognitiveComputations ---
  M("venice/uncensored", "Uncensored", "CognitiveComputations", "text", ["text"], {contextK: 128}),
  // --- Cohere ---
  M("cohere/command-a-plus-05-2026", "Command A+", "Cohere", "text", ["text"], {contextK: 192}),
  M("cohere/north-mini-code", "North Mini Code (free)", "Cohere", "text", ["text"], {free: true, contextK: 256}),
  M("cohere/command-a-03-2025", "Command A", "Cohere", "text", ["text"], {contextK: 256}),
  // --- DeepSeek ---
  M("deepseek/deepseek-v4.1-flash", "DeepSeek V4.1 Flash 1017", "DeepSeek", "text", ["text"], {contextK: 1048}),
  M("deepseek/deepseek-v4-pro", "DeepSeek V4 Pro 0813", "DeepSeek", "text", ["text"], {contextK: 1048}),
  M("deepseek/deepseek-v4-flash", "DeepSeek V4 Flash 0731", "DeepSeek", "text", ["text"], {contextK: 1048}),
  M("deepseek/deepseek-chat-v3", "DeepSeek V3", "DeepSeek", "text", ["text"], {contextK: 163}),
  // --- Dots Studio ---
  M("dots-studio/dots-3-note-preview", "Dots Studio: Dots3-Note Preview (free)", "Dots Studio", "text", ["text"], {free: true, contextK: 512}),
  // --- Google ---
  M("google/gemma-4-26b-a4b-it", "Gemma 4 26B A4B  (free)", "Google", "text", ["text"], {free: true, contextK: 262}),
  M("google/gemma-4-31b-it", "Gemma 4 31B (free)", "Google", "text", ["text"], {free: true, contextK: 262}),
  M("google/gemini-2.5-pro-preview-06-05", "Gemini 2.5 Pro Preview 06-05", "Google", "text", ["text"], {contextK: 1048}),
  // --- Liquid ---
  M("liquid/lfm-2.5-2.6b", "LFM2.5-2.6B (free)", "Liquid", "text", ["text"], {free: true, contextK: 65}),
  // --- Meta-Llama ---
  M("meta-llama/llama-4-maverick-17b-128e-instruct", "Llama 4 Maverick", "Meta-Llama", "text", ["text"], {contextK: 524}),
  M("meta-llama/llama-4-scout-17b-16e-instruct", "Llama 4 Scout", "Meta-Llama", "text", ["text"], {contextK: 1310}),
  // --- Mistral ---
  M("mistralai/mistral-medium-3.5", "Mistral Medium 3.5", "Mistral", "text", ["text"], {contextK: 262}),
  M("mistralai/mistral-small-3.2-24b-instruct-2506", "Mistral Small 3.2 24B", "Mistral", "text", ["text"], {contextK: 256}),
  M("mistralai/mistral-small-3.1-24b-instruct-2503", "Mistral Small 3.1 24B", "Mistral", "text", ["text"], {contextK: 128}),
  M("mistralai/mistral-saba-2502", "Saba", "Mistral", "text", ["text"], {contextK: 32}),
  // --- MoonshotAI ---
  M("moonshotai/kimi-k2.5-0127", "Kimi K2.5", "MoonshotAI", "text", ["text"], {contextK: 262}),
  // --- NVIDIA ---
  M("nvidia/nemotron-3.5-super-vl", "Nemotron 3.5 Super VL (free)", "NVIDIA", "text", ["text"], {free: true, contextK: 1000}),
  M("nvidia/nemotron-3.5-lightning", "Nemotron 3.5 Lightning (free)", "NVIDIA", "text", ["text"], {free: true, contextK: 1000}),
  M("nvidia/nemotron-3.5-content-safety", "Nemotron 3.5 Content Safety (free)", "NVIDIA", "text", ["text"], {free: true, contextK: 128}),
  M("nvidia/nemotron-3-ultra-550b-a55b", "Nemotron 3 Ultra (free)", "NVIDIA", "text", ["text"], {free: true, contextK: 1000}),
  M("nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "Nemotron 3 Nano Omni (free)", "NVIDIA", "text", ["text"], {free: true, contextK: 256}),
  // --- OpenAI ---
  M("openai/gpt-5-pro-2025-10-06", "GPT-5 Pro", "OpenAI", "text", ["text"], {contextK: 400}),
  M("openai/gpt-5-2025-08-07", "GPT-5", "OpenAI", "text", ["text"], {contextK: 400}),
  M("openai/gpt-5-mini-2025-08-07", "GPT-5 Mini", "OpenAI", "text", ["text"], {contextK: 400}),
  M("openai/gpt-5-nano-2025-08-07", "GPT-5 Nano", "OpenAI", "text", ["text"], {contextK: 400}),
  M("openai/o3-pro-2025-06-10", "o3 Pro", "OpenAI", "text", ["text"], {contextK: 200}),
  M("openai/o3-2025-04-16", "o3", "OpenAI", "text", ["text"], {contextK: 200}),
  M("openai/gpt-4.1-2025-04-14", "GPT-4.1", "OpenAI", "text", ["text"], {contextK: 1047}),
  M("openai/gpt-4.1-mini-2025-04-14", "GPT-4.1 Mini", "OpenAI", "text", ["text"], {contextK: 1047}),
  M("openai/gpt-4.1-nano-2025-04-14", "GPT-4.1 Nano", "OpenAI", "text", ["text"], {contextK: 1047}),
  // --- Qwen ---
  M("qwen/qwen3.8-max", "Qwen3.8 Max (0902)", "Qwen", "text", ["text"], {contextK: 1000}),
  M("qwen/qwen3.5-plus", "Qwen3.5 Plus 2026-04-20", "Qwen", "text", ["text"], {contextK: 1000}),
  M("qwen/qwen3.6-plus-04-02", "Qwen3.6 Plus", "Qwen", "text", ["text"], {contextK: 1000}),
  M("qwen/qwen3.5-flash", "Qwen3.5-Flash", "Qwen", "text", ["text"], {contextK: 1000}),
  M("qwen/qwen3-coder-next-2025-02-03", "Qwen3 Coder Next", "Qwen", "text", ["text"], {contextK: 262}),
  M("qwen/qwen3-next-80b-a3b-instruct-2509", "Qwen3 Next 80B A3B Instruct", "Qwen", "text", ["text"], {contextK: 262}),
  M("qwen/qwen3-coder-480b-a35b-07-25", "Qwen3 Coder 480B A35B", "Qwen", "text", ["text"], {contextK: 262}),
  M("qwen/qwen3-235b-a22b-07-25", "Qwen3 235B A22B Instruct 2507", "Qwen", "text", ["text"], {contextK: 262}),
  M("qwen/qwen3-30b-a3b-04-28", "Qwen3 30B A3B", "Qwen", "text", ["text"], {contextK: 40}),
  M("qwen/qwen3-14b-04-28", "Qwen3 14B", "Qwen", "text", ["text"], {contextK: 40}),
  M("qwen/qwen3-32b-04-28", "Qwen3 32B", "Qwen", "text", ["text"], {contextK: 131}),
  M("qwen/qwen-plus-2025-01-25", "Qwen-Plus", "Qwen", "text", ["text"], {contextK: 1000}),
  // --- Recursive ---
  M("recursive/flint-v1.0", "Flint (free)", "Recursive", "text", ["text"], {free: true, contextK: 262}),
  // --- Rekaai ---
  M("rekaai/reka-edge-2603", "Reka Edge", "Rekaai", "text", ["text"], {contextK: 16}),
  // --- Sakana ---
  M("sakana/namazu", "Sakana Namazu", "Sakana", "text", ["text"], {contextK: 262}),
  // --- XingChen ---
  M("xingchen-agi/xing4.0-29b-a4b", "Xing4.0 29B A4B (free)", "XingChen", "text", ["text"], {free: true, contextK: 262}),
  // --- z.ai ---
  M("z-ai/glm-4.6", "Z.ai: GLM 4.6V", "z.ai", "text", ["text"], {contextK: 131}),

  // --- NVIDIA NIM (integrate.api.nvidia.com) ---
  // Served by the NIM chat completions endpoint, not OpenRouter, so they work
  // on the NVIDIA key alone. Every entry here answered a live chat completion;
  // the other ~70 ids the NIM catalog advertises return 404 and are omitted.
  // Slugs are prefixed with `nim/` to avoid colliding with OpenRouter slugs.
  M("nim/nvidia/nemotron-3-ultra-550b-a55b", "Nemotron 3 Ultra 550B", "NVIDIA NIM", "reasoning", ["text", "reasoning"], {provider: "nvidia", free: true, contextK: 128, featured: true}),
  M("nim/nvidia/nemotron-3.5-super-vl-120b-a12b", "Nemotron 3.5 Super VL 120B", "NVIDIA NIM", "vision", ["vision", "text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "Nemotron 3 Nano Omni 30B", "NVIDIA NIM", "reasoning", ["text", "reasoning", "vision"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/nvidia/nemotron-3.5-lightning-30b-a3b", "Nemotron 3.5 Lightning 30B", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/nvidia/nemotron-3.5-bolt-e4b", "Nemotron 3.5 Bolt E4B", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/moonshotai/kimi-k3.1-pro", "Kimi K3.1 Pro (NIM)", "NVIDIA NIM", "code", ["code", "text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/meta/muse-glimmer-30b", "Muse Glimmer 30B", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/minimaxai/minimax-m3.1-flash", "MiniMax M3.1 Flash (NIM)", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/mistralai/mistral-large-4-1t-a52b", "Mistral Large 4 1T", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/poolside/laguna-xs-2.1", "Laguna XS 2.1", "NVIDIA NIM", "code", ["code", "text"], {provider: "nvidia", free: true, contextK: 128}),
  M("nim/z-ai/glm-5.3-flash", "GLM 5.3 Flash (NIM)", "NVIDIA NIM", "text", ["text"], {provider: "nvidia", free: true, contextK: 128}),
];

export const MODEL_COUNT = MODEL_CATALOG.length;
export const FREE_MODELS = MODEL_CATALOG.filter((m) => m.free);
export const FREE_MODEL_COUNT = FREE_MODELS.length;
export const VENDOR_COUNT = new Set(MODEL_CATALOG.map((m) => m.vendor)).size;
export const MAX_CONTEXT_K = Math.max(...MODEL_CATALOG.map((m) => m.contextK ?? 0));

export const FEATURED_SLUGS = MODEL_CATALOG.filter((m) => m.featured).map((m) => m.slug);

export function getModelBySlug(slug: string): NovaModel | undefined {
  return MODEL_CATALOG.find((m) => m.slug === slug);
}

export const CAPABILITY_META: Record<ModelCapability, {label: string; description: string; color: string}> = {
  text: {label: "Text", description: "Writing, ideas & answers", color: "text-sky-600 dark:text-sky-400"},
  code: {label: "Code", description: "Programming & debugging", color: "text-emerald-600 dark:text-emerald-400"},
  web: {label: "Website", description: "Complete HTML sites", color: "text-orange-600 dark:text-orange-400"},
  reasoning: {label: "Reasoning", description: "Deep multi-step thinking", color: "text-violet-600 dark:text-violet-400"},
  vision: {label: "Vision", description: "Understand images", color: "text-pink-600 dark:text-pink-400"},
  image: {label: "Image", description: "Generate images", color: "text-fuchsia-600 dark:text-fuchsia-400"},
  video: {label: "Video", description: "Video direction", color: "text-rose-600 dark:text-rose-400"},
  audio: {label: "Audio", description: "Audio & music design", color: "text-amber-600 dark:text-amber-400"},
  files: {label: "Files", description: "Create & edit files", color: "text-cyan-600 dark:text-cyan-400"},
};

// Measured on this deployment: DeepSeek V4.1 Flash answers a short prompt in
// ~2.4s, gpt-5-mini in ~6.9s, because gpt-5-mini spends it all reasoning.
export const DEFAULT_MODEL_SLUG = "deepseek/deepseek-v4.1-flash";

