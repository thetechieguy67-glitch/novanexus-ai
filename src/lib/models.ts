// ---------------------------------------------------------------------------
// NovaNexus V2.26 — OpenRouter model catalog
// Every slug in this file was verified against GET /api/v1/models, so a pick
// here always resolves. Each model has a dedicated task (its first capability
// is the default one shown in the picker). All run through the OpenRouter
// chat-completions endpoint with the OPENROUTER_API_KEY.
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
  slug: string; // OpenRouter model id
  name: string; // display name
  vendor: string;
  task: string; // what this model is for
  capabilities: ModelCapability[];
  contextK?: number; // context window in thousands (display)
  maxTokens?: number;
  temperature?: number;
  featured?: boolean;
  free?: boolean; // $0 in / $0 out on OpenRouter — no credits needed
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
  // --- OpenAI ---
  M("openai/gpt-5.1", "GPT-5.1", "OpenAI", "Best overall conversation", ["text", "reasoning", "code"], { featured: true, contextK: 400, temperature: 1 }),
  M("openai/gpt-5-mini", "GPT-5 Mini", "OpenAI", "Fast everyday assistant", ["text", "code", "reasoning"], { contextK: 400, temperature: 1 }),
  M("openai/gpt-5-nano", "GPT-5 Nano", "OpenAI", "Instant short answers", ["text"], { contextK: 400, temperature: 1 }),
  M("openai/gpt-5.4", "GPT-5.4", "OpenAI", "Frontier generalist", ["text", "code", "reasoning", "vision"], { contextK: 1050 }),
  M("openai/gpt-5.3-codex", "GPT-5.3 Codex", "OpenAI", "Deep code generation", ["code", "text"], { contextK: 400 }),
  M("openai/o3", "o3", "OpenAI", "Math, logic & science", ["reasoning", "code"], { contextK: 200, temperature: 1 }),
  M("openai/gpt-4.1", "GPT-4.1", "OpenAI", "Long-document analysis", ["text", "code"], { contextK: 1047 }),
  M("openai/gpt-4.1-mini", "GPT-4.1 Mini", "OpenAI", "Balanced speed & quality", ["text", "code", "vision"], { contextK: 1047 }),
  M("openai/gpt-4o", "GPT-4o", "OpenAI", "Multimodal all-rounder", ["text", "vision", "code"], { featured: true, contextK: 128 }),
  M("openai/gpt-4o-mini", "GPT-4o mini", "OpenAI", "Cheap fast chat", ["text", "vision"], { contextK: 128 }),
  M("openai/gpt-oss-120b", "GPT-OSS 120B", "OpenAI", "Open-weight powerhouse", ["text", "code", "reasoning"], { contextK: 131 }),
  M("openai/gpt-oss-20b", "GPT-OSS 20B", "OpenAI", "Lightweight open model", ["text"], { contextK: 131 }),
  M("openai/gpt-5-image", "GPT-5 Image", "OpenAI", "Native image generation", ["image", "text"], { contextK: 400 }),
  M("openai/gpt-audio-mini", "GPT Audio Mini", "OpenAI", "Audio-aware chat", ["audio", "text"], { contextK: 128 }),

  // --- Anthropic ---
  M("anthropic/claude-opus-4.1", "Claude Opus 4.1", "Anthropic", "Deep reasoning & writing", ["text", "code", "reasoning"], { featured: true, contextK: 200 }),
  M("anthropic/claude-opus-4.5", "Claude Opus 4.5", "Anthropic", "Complex agentic tasks", ["text", "code"], { contextK: 200 }),
  M("anthropic/claude-opus-4.8", "Claude Opus 4.8", "Anthropic", "Long-horizon autonomy", ["text", "reasoning", "code"], { contextK: 1000 }),
  M("anthropic/claude-sonnet-4.5", "Claude Sonnet 4.5", "Anthropic", "Elite coding partner", ["code", "text", "web"], { featured: true, contextK: 1000 }),
  M("anthropic/claude-sonnet-4.6", "Claude Sonnet 4.6", "Anthropic", "Balanced daily driver", ["text", "code", "reasoning"], { contextK: 1000 }),
  M("anthropic/claude-haiku-4.5", "Claude Haiku 4.5", "Anthropic", "Snappy replies", ["text"], { contextK: 200 }),

  // --- Google ---
  M("google/gemini-2.5-pro", "Gemini 2.5 Pro", "Google", "Huge-context analysis", ["text", "vision", "code", "reasoning"], { featured: true, contextK: 1048 }),
  M("google/gemini-3.1-pro-preview", "Gemini 3.1 Pro", "Google", "Frontier multimodal reasoning", ["text", "vision", "reasoning", "code"], { contextK: 1048 }),
  M("google/gemini-3.8-flash", "Gemini 3.8 Flash", "Google", "Fast frontier flash", ["text", "vision", "code"], { contextK: 1048 }),
  M("google/gemini-2.5-flash", "Gemini 2.5 Flash", "Google", "Fast multimodal work", ["text", "vision", "code"], { contextK: 1048 }),
  M("google/gemini-2.5-flash-lite", "Gemini 2.5 Flash Lite", "Google", "Cheapest Gemini", ["text"], { contextK: 1048 }),
  M("google/gemini-2.5-flash-image", "Gemini 2.5 Flash Image", "Google", "Native image generation", ["image", "text"], { featured: true, contextK: 32, maxTokens: 2048 }),
  M("google/gemini-3.1-flash-image", "Nano Banana 2", "Google", "Pro-grade image edits", ["image", "text"], { contextK: 131, maxTokens: 2048 }),
  M("google/gemini-nano-banana-2.1", "Nano Banana 2.1", "Google", "Sharpest text in images", ["image", "text"], { contextK: 65, maxTokens: 2048 }),
  M("google/gemma-4-31b-it", "Gemma 4 31B", "Google", "Open multimodal chat", ["text", "vision"], { contextK: 262 }),
  M("google/gemma-4-26b-a4b-it", "Gemma 4 26B A4B", "Google", "Efficient open MoE", ["text", "vision"], { contextK: 262 }),

  // --- xAI ---
  M("x-ai/grok-4.7", "Grok 4.7", "xAI", "Realtime-flavored reasoning", ["text", "reasoning", "code"], { contextK: 500 }),
  M("x-ai/grok-4.6", "Grok 4.6", "xAI", "Contrarian analysis", ["text", "reasoning"], { contextK: 500 }),
  M("x-ai/grok-build-0.1", "Grok Build", "xAI", "Rapid code iteration", ["code", "text"], { contextK: 256 }),
  M("x-ai/grok-4.20", "Grok 4.20", "xAI", "2M-context reader", ["text", "vision"], { contextK: 2000 }),

  // --- DeepSeek ---
  M("deepseek/deepseek-r1-0528", "DeepSeek R1", "DeepSeek", "Open reasoning champion", ["reasoning", "text", "code"], { featured: true, contextK: 163 }),
  M("deepseek/deepseek-v4-pro", "DeepSeek V4 Pro", "DeepSeek", "Flagship open reasoning", ["reasoning", "text", "code"], { contextK: 1048 }),
  M("deepseek/deepseek-v4-flash", "DeepSeek V4 Flash", "DeepSeek", "Fast cheap generalist", ["text", "code"], { contextK: 1048 }),
  M("deepseek/deepseek-v3.2", "DeepSeek V3.2", "DeepSeek", "General open chat", ["text", "code"], { contextK: 163 }),
  M("deepseek/deepseek-v4-flash-vision-exp", "DeepSeek V4 Vision", "DeepSeek", "Open vision chat", ["vision", "text"], { contextK: 1048 }),

  // --- Meta ---
  M("meta/muse-spark-open", "Muse Spark", "Meta", "Open omni model", ["text", "vision", "audio"], { contextK: 1048 }),
  M("meta-llama/llama-4-maverick", "Llama 4 Maverick", "Meta", "Open multimodal MoE", ["text", "vision"], { contextK: 524 }),
  M("meta-llama/llama-4-scout", "Llama 4 Scout", "Meta", "Big-context reader", ["text", "vision"], { contextK: 327 }),
  M("meta-llama/llama-3.3-70b-instruct", "Llama 3.3 70B", "Meta", "Reliable open chat", ["text"], { contextK: 131 }),

  // --- Qwen ---
  M("qwen/qwen3.8-max-prime", "Qwen3.8 Max Prime", "Alibaba", "Flagship open MoE", ["text", "code", "reasoning"], { contextK: 1000 }),
  M("qwen/qwen3.8-flash", "Qwen3.8 Flash", "Alibaba", "Fast multilingual", ["text", "vision"], { contextK: 1000 }),
  M("qwen/qwen3-coder-next", "Qwen3 Coder Next", "Alibaba", "Agentic coding", ["code", "web"], { contextK: 262 }),
  M("qwen/qwen3-vl-235b-a22b-instruct", "Qwen3 VL 235B", "Alibaba", "Document & chart vision", ["vision", "text"], { contextK: 262 }),
  M("qwen/qwen-2.5-72b-instruct", "Qwen2.5 72B", "Alibaba", "Classic instruct", ["text"], { contextK: 32 }),
  M("qwen/qwen2.5-vl-72b-instruct", "Qwen2.5 VL 72B", "Alibaba", "Screenshot understanding", ["vision", "text"], { contextK: 128 }),

  // --- Mistral ---
  M("mistralai/mistral-large-4-0", "Mistral Large 4", "Mistral", "EU flagship reasoning", ["text", "code"], { contextK: 1048 }),
  M("mistralai/mistral-medium-3.1", "Mistral Medium 3.1", "Mistral", "Efficient mid-size", ["text"], { contextK: 131 }),
  M("mistralai/mistral-small-2603", "Mistral Small", "Mistral", "Low-cost EU chat", ["text", "vision"], { contextK: 262 }),
  M("mistralai/codestral-2508", "Codestral", "Mistral", "Code completion specialist", ["code"], { contextK: 256 }),
  M("mistralai/devstral-2512", "Devstral", "Mistral", "Repo-scale code agent", ["code", "files"], { contextK: 262 }),

  // --- Amazon ---
  M("amazon/nova-premier-v1", "Nova Premier", "Amazon", "Enterprise assistant", ["text", "vision"], { contextK: 1000 }),
  M("amazon/nova-pro-v1", "Nova Pro", "Amazon", "Balanced enterprise", ["text", "vision"], { contextK: 300 }),
  M("amazon/nova-lite-v1", "Nova Lite", "Amazon", "Fast multimodal", ["text", "vision"], { contextK: 300 }),

  // --- Cohere ---
  M("cohere/command-a", "Command A", "Cohere", "Enterprise RAG & tools", ["text"], { contextK: 256 }),
  M("cohere/command-r-plus-08-2024", "Command R+", "Cohere", "Cited long answers", ["text"], { contextK: 128 }),
  M("cohere/north-mini-code:free", "North Mini Code", "Cohere", "Free coding specialist", ["code"], { contextK: 256, free: true }),

  // --- Perplexity ---
  M("perplexity/sonar-pro", "Sonar Pro", "Perplexity", "Research with sources", ["text"], { contextK: 200 }),
  M("perplexity/sonar", "Sonar", "Perplexity", "Quick web answers", ["text"], { contextK: 127 }),

  // --- Microsoft / Nous ---
  M("microsoft/phi-4", "Phi-4", "Microsoft", "Small-but-mighty math", ["reasoning", "text"], { contextK: 16 }),
  M("nousresearch/hermes-4-405b", "Hermes 4 405B", "Nous Research", "Steerable open model", ["text"], { contextK: 131 }),

  // --- Moonshot / Z.AI / MiniMax ---
  M("moonshotai/kimi-k3", "Kimi K3", "Moonshot AI", "Long agentic tasks", ["text", "code"], { contextK: 1048 }),
  M("moonshotai/kimi-k2.7-code", "Kimi K2.7 Code", "Moonshot AI", "Front-end generation", ["code", "web"], { contextK: 262 }),
  M("z-ai/glm-4.6", "GLM 4.6", "Z.AI", "Coding & agents", ["code", "text"], { contextK: 200 }),
  M("z-ai/glm-5.3-flash", "GLM 5.3 Flash", "Z.AI", "Cheap coding chat", ["code", "text"], { contextK: 1048 }),
  M("minimax/minimax-m3", "MiniMax M3", "MiniMax", "Long-form agent work", ["text", "code"], { contextK: 1048 }),

  // --- Video / ByteDance ---
  M("bytedance-seed/seed-2-1-turbo", "Seedance 2.1 Turbo", "ByteDance", "Cinematic video direction", ["video"], { contextK: 262 }),
  M("bytedance-seed/seed-1.6", "Seed 1.6", "ByteDance", "Shot planning & storyboards", ["video", "text"], { contextK: 262 }),

  // --- Free tier (no credits required) ---
  M("openrouter/free", "Free Models Router", "OpenRouter", "Auto-routes to a free model", ["text", "vision"], { contextK: 200, free: true, featured: true }),
  M("nvidia/nemotron-3.5-super-vl:free", "Nemotron 3.5 Super VL", "NVIDIA", "Free vision & video reading", ["vision", "text"], { contextK: 1000, free: true }),
  M("nvidia/nemotron-3.5-lightning:free", "Nemotron 3.5 Lightning", "NVIDIA", "Free ultra-fast chat", ["text"], { contextK: 1000, free: true }),
  M("nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra", "NVIDIA", "Free 550B reasoning", ["reasoning", "text"], { contextK: 1000, free: true }),
  M("nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "Nemotron 3 Nano Omni", "NVIDIA", "Free omni reasoning", ["reasoning", "text", "vision", "audio"], { contextK: 256, free: true }),
  M("nvidia/nemotron-3.5-content-safety:free", "Nemotron Content Safety", "NVIDIA", "Free safety classification", ["text"], { contextK: 128, free: true }),
  M("google/gemma-4-31b-it:free", "Gemma 4 31B (free)", "Google", "Free Gemma flagship", ["text", "vision"], { contextK: 262, free: true }),
  M("google/gemma-4-26b-a4b-it:free", "Gemma 4 26B A4B (free)", "Google", "Free Gemma MoE", ["text", "vision"], { contextK: 262, free: true }),
  M("google/lyria-3-pro-preview", "Lyria 3 Pro", "Google", "Free music generation", ["audio"], { contextK: 1048, free: true }),
  M("google/lyria-3-clip-preview", "Lyria 3 Clips", "Google", "Free music clips", ["audio"], { contextK: 1048, free: true }),
  M("thinkingmachines/inkling:free", "Inkling", "Thinking Machines", "Free multimodal flagship", ["text", "vision", "audio"], { contextK: 1048, free: true }),
  M("thinkingmachines/inkling-small:free", "Inkling Small", "Thinking Machines", "Fast free multimodal", ["text", "vision"], { contextK: 1048, free: true }),
  M("liquid/lfm-2.5-2.6b:free", "LFM 2.5", "Liquid AI", "Tiny free chat", ["text"], { contextK: 65, free: true }),
  M("recursive/flint-v1.0:free", "Flint", "Recursive", "Free long-context chat", ["text"], { contextK: 262, free: true }),
  M("xingchen-agi/xing4.0-29b-a4b:free", "Xing4.0 29B", "XingChen", "Free bilingual MoE", ["text"], { contextK: 262, free: true }),
  M("dots-studio/dots-3-note-preview:free", "Dots3 Note", "Dots Studio", "Free notes & screenshots", ["text", "vision"], { contextK: 512, free: true }),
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

export const CAPABILITY_META: Record<
  ModelCapability,
  { label: string; description: string; color: string }
> = {
  text: { label: "Text", description: "Writing, ideas & answers", color: "text-sky-600 dark:text-sky-400" },
  code: { label: "Code", description: "Programming & debugging", color: "text-emerald-600 dark:text-emerald-400" },
  web: { label: "Website", description: "Complete HTML sites", color: "text-orange-600 dark:text-orange-400" },
  reasoning: { label: "Reasoning", description: "Deep multi-step thinking", color: "text-violet-600 dark:text-violet-400" },
  vision: { label: "Vision", description: "Understand images", color: "text-pink-600 dark:text-pink-400" },
  image: { label: "Image", description: "Generate images", color: "text-fuchsia-600 dark:text-fuchsia-400" },
  video: { label: "Video", description: "Video direction", color: "text-rose-600 dark:text-rose-400" },
  audio: { label: "Audio", description: "Audio & music design", color: "text-amber-600 dark:text-amber-400" },
  files: { label: "Files", description: "Create & edit files", color: "text-cyan-600 dark:text-cyan-400" },
};

export const DEFAULT_MODEL_SLUG = "openai/gpt-5-mini";
