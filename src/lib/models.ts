// ---------------------------------------------------------------------------
// NovaNexus V2.26 — OpenRouter model catalog
// 62 models. Each has a dedicated task (its first capability is the default
// one shown in the picker). All run through the OpenRouter chat-completions
// endpoint with the OPENROUTER_API_KEY.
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
  M("openai/gpt-5-chat", "GPT-5 Chat", "OpenAI", "Best overall conversation", ["text", "reasoning", "code"], { featured: true, contextK: 400, temperature: 1 }),
  M("openai/gpt-5-mini", "GPT-5 Mini", "OpenAI", "Fast everyday assistant", ["text", "code", "reasoning"], { contextK: 400, temperature: 1 }),
  M("openai/gpt-5-nano", "GPT-5 Nano", "OpenAI", "Instant short answers", ["text"], { contextK: 400, temperature: 1 }),
  M("openai/o4-mini", "o4 Mini", "OpenAI", "Math, logic & science", ["reasoning", "code"], { contextK: 200, temperature: 1 }),
  M("openai/gpt-4.1", "GPT-4.1", "OpenAI", "Long-document analysis", ["text", "code"], { contextK: 1047 }),
  M("openai/gpt-4.1-mini", "GPT-4.1 Mini", "OpenAI", "Balanced speed & quality", ["text", "code", "vision"], { contextK: 1047 }),
  M("openai/gpt-4o", "GPT-4o", "OpenAI", "Multimodal all-rounder", ["text", "vision", "code"], { featured: true, contextK: 128 }),
  M("openai/gpt-4o-mini", "GPT-4o mini", "OpenAI", "Cheap fast chat", ["text", "vision"], { contextK: 128 }),
  M("openai/gpt-oss-120b", "GPT-OSS 120B", "OpenAI", "Open-weight powerhouse", ["text", "code", "reasoning"], { contextK: 131 }),
  M("openai/gpt-oss-20b", "GPT-OSS 20B", "OpenAI", "Lightweight open model", ["text"], { contextK: 131 }),

  // --- Anthropic ---
  M("anthropic/claude-opus-4.1", "Claude Opus 4.1", "Anthropic", "Deep reasoning & writing", ["text", "code", "reasoning"], { featured: true, contextK: 200 }),
  M("anthropic/claude-opus-4", "Claude Opus 4", "Anthropic", "Complex agentic tasks", ["text", "code"], { contextK: 200 }),
  M("anthropic/claude-sonnet-4.5", "Claude Sonnet 4.5", "Anthropic", "Elite coding partner", ["code", "text", "web"], { featured: true, contextK: 1000 }),
  M("anthropic/claude-sonnet-4", "Claude Sonnet 4", "Anthropic", "Balanced daily driver", ["text", "code"], { contextK: 1000 }),
  M("anthropic/claude-3.7-sonnet", "Claude 3.7 Sonnet", "Anthropic", "Thoughtful long-form", ["text", "reasoning"], { contextK: 200 }),
  M("anthropic/claude-3.5-haiku", "Claude 3.5 Haiku", "Anthropic", "Snappy replies", ["text"], { contextK: 200 }),

  // --- Google ---
  M("google/gemini-2.5-pro", "Gemini 2.5 Pro", "Google", "Huge-context analysis", ["text", "vision", "code", "reasoning"], { featured: true, contextK: 1048 }),
  M("google/gemini-2.5-flash", "Gemini 2.5 Flash", "Google", "Fast multimodal work", ["text", "vision", "code"], { contextK: 1048 }),
  M("google/gemini-2.5-flash-lite", "Gemini 2.5 Flash Lite", "Google", "Cheapest Gemini", ["text"], { contextK: 1048 }),
  M("google/gemini-2.0-flash-001", "Gemini 2.0 Flash", "Google", "Real-time multimodal", ["text", "vision"], { contextK: 1048 }),
  M("google/gemma-3-27b-it", "Gemma 3 27B", "Google", "Open lightweight chat", ["text", "vision"], { contextK: 96 }),
  M("google/gemini-2.5-flash-image", "Gemini 2.5 Flash Image", "Google", "Native image generation", ["image", "text"], { featured: true, contextK: 32, maxTokens: 2048 }),

  // --- xAI ---
  M("x-ai/grok-4", "Grok 4", "xAI", "Realtime-flavored reasoning", ["text", "reasoning", "code"], { contextK: 256 }),
  M("x-ai/grok-code-fast-1", "Grok Code Fast", "xAI", "Rapid code iteration", ["code"], { contextK: 256 }),

  // --- DeepSeek ---
  M("deepseek/deepseek-r1-0528", "DeepSeek R1", "DeepSeek", "Open reasoning champion", ["reasoning", "text", "code"], { featured: true, contextK: 163 }),
  M("deepseek/deepseek-chat-v3.1", "DeepSeek V3.1", "DeepSeek", "General open chat", ["text", "code"], { contextK: 163 }),
  M("deepseek/deepseek-chat", "DeepSeek V3", "DeepSeek", "Budget workhorse", ["text"], { contextK: 163 }),

  // --- Meta ---
  M("meta-llama/llama-4-maverick", "Llama 4 Maverick", "Meta", "Open multimodal MoE", ["text", "vision"], { contextK: 1048 }),
  M("meta-llama/llama-4-scout", "Llama 4 Scout", "Meta", "10M-context reader", ["text", "vision"], { contextK: 10000 }),
  M("meta-llama/llama-3.3-70b-instruct", "Llama 3.3 70B", "Meta", "Reliable open chat", ["text"], { contextK: 131 }),

  // --- Qwen ---
  M("qwen/qwen3-235b-a22b", "Qwen3 235B", "Alibaba", "Flagship open MoE", ["text", "code", "reasoning"], { contextK: 131 }),
  M("qwen/qwen3-coder-480b", "Qwen3 Coder 480B", "Alibaba", "Agentic coding", ["code", "web"], { contextK: 262 }),
  M("qwen/qwen3-max", "Qwen3 Max", "Alibaba", "Max-size generalist", ["text"], { contextK: 262 }),
  M("qwen/qwen2.5-vl-72b-instruct", "Qwen2.5 VL 72B", "Alibaba", "Document & chart vision", ["vision", "text"], { contextK: 32 }),
  M("qwen/qwen-2.5-72b-instruct", "Qwen2.5 72B", "Alibaba", "Classic instruct", ["text"], { contextK: 32 }),

  // --- Mistral ---
  M("mistralai/mistral-large-2411", "Mistral Large", "Mistral", "EU flagship reasoning", ["text", "code"], { contextK: 128 }),
  M("mistralai/mistral-medium-3.1", "Mistral Medium 3.1", "Mistral", "Efficient mid-size", ["text"], { contextK: 128 }),
  M("mistralai/mistral-small-3.2-24b", "Mistral Small 3.2", "Mistral", "Low-cost EU chat", ["text"], { contextK: 96 }),
  M("mistralai/codestral-2508", "Codestral", "Mistral", "Code completion specialist", ["code"], { contextK: 256 }),
  M("mistralai/pixtral-large-2411", "Pixtral Large", "Mistral", "Vision + text", ["vision", "text"], { contextK: 131 }),
  M("mistralai/magistral-medium-2506", "Magistral Medium", "Mistral", "Transparent reasoning", ["reasoning"], { contextK: 40 }),

  // --- Amazon ---
  M("amazon/nova-pro-v1", "Nova Pro", "Amazon", "Enterprise assistant", ["text", "vision"], { contextK: 300 }),
  M("amazon/nova-lite-v1", "Nova Lite", "Amazon", "Fast multimodal", ["text", "vision"], { contextK: 300 }),
  M("amazon/nova-micro-v1", "Nova Micro", "Amazon", "Ultra-low latency", ["text"], { contextK: 128 }),

  // --- Cohere ---
  M("cohere/command-a", "Command A", "Cohere", "Enterprise RAG & tools", ["text"], { contextK: 256 }),
  M("cohere/command-r-plus-08-2024", "Command R+", "Cohere", "Cited long answers", ["text"], { contextK: 128 }),

  // --- Perplexity ---
  M("perplexity/sonar-pro", "Sonar Pro", "Perplexity", "Research with sources", ["text"], { contextK: 200 }),
  M("perplexity/sonar", "Sonar", "Perplexity", "Quick web answers", ["text"], { contextK: 127 }),

  // --- Microsoft ---
  M("microsoft/phi-4", "Phi-4", "Microsoft", "Small-but-mighty math", ["reasoning", "text"], { contextK: 16 }),
  M("microsoft/phi-4-multimodal-instruct", "Phi-4 Multimodal", "Microsoft", "Compact vision chat", ["vision", "text"], { contextK: 131 }),

  // --- Nous / Liquid ---
  M("nousresearch/hermes-4-405b", "Hermes 4 405B", "Nous Research", "Steerable open model", ["text"], { contextK: 131 }),
  M("liquid/lfm-7b", "LFM 7B", "Liquid AI", "Edge-efficient chat", ["text"], { contextK: 32 }),

  // --- Moonshot / Z.AI / Baidu ---
  M("moonshotai/kimi-k2-0905-preview", "Kimi K2", "Moonshot AI", "Long agentic tasks", ["text", "code"], { contextK: 256 }),
  M("z-ai/glm-4.6", "GLM 4.6", "Z.AI", "Coding & agents", ["code", "text"], { contextK: 200 }),
  M("baidu/ernie-4.5-300b-a47b", "ERNIE 4.5", "Baidu", "Bilingual powerhouse", ["text"], { contextK: 123 }),

  // --- Video ---
  M("bytedance/seedance-1-pro", "Seedance 1 Pro", "ByteDance", "Cinematic video direction", ["video"], { contextK: 32 }),

  // --- Free tier & community ---
  M("meta-llama/llama-3.2-11b-vision-instruct:free", "Llama 3.2 Vision", "Meta", "Free vision model", ["vision", "text"], { contextK: 131 }),
  M("mistralai/mistral-7b-instruct:free", "Mistral 7B", "Mistral", "Free fast chat", ["text"], { contextK: 32 }),
  M("deepseek/deepseek-r1:free", "DeepSeek R1 (free)", "DeepSeek", "Free reasoning", ["reasoning"], { contextK: 163 }),
  M("google/gemma-3-12b-it:free", "Gemma 3 12B", "Google", "Free Gemma", ["text"], { contextK: 96 }),
  M("qwen/qwen3-30b-a3b:free", "Qwen3 30B A3B", "Alibaba", "Free Qwen3", ["text"], { contextK: 131 }),
  M("shisa-ai/shisa-v2-llama-3.3-70b:free", "Shisa V2 70B", "Shisa AI", "Free JP/EN chat", ["text"], { contextK: 32 }),
  M("tngtech/deepseek-r1t2-chimera:free", "DeepSeek T2 Chimera", "TNG", "Free reasoning blend", ["reasoning"], { contextK: 163 }),
  M("aion-labs/aion-1.0-mini", "Aion 1.0 Mini", "Aion Labs", "Compact reasoning", ["text"], { contextK: 128 }),
  M("arcee-ai/afm-4.5b", "AFM 4.5B", "Arcee AI", "Tiny specialist", ["text"], { contextK: 64 }),
  M("openai/gpt-4o-audio-preview", "GPT-4o Audio", "OpenAI", "Audio-aware chat", ["audio", "text"], { contextK: 128 }),
  M("google/gemini-2.0-flash-exp:free", "Gemini 2.0 Flash Exp", "Google", "Free multimodal standby", ["vision", "text"], { contextK: 1048 }),
];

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
