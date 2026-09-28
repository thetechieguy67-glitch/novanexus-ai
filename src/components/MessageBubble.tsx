import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { CAPABILITY_META, getModelBySlug, type ModelCapability } from "@/lib/models";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  FolderPlus,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";

export interface ChatMessage {
  _id: string;
  role: "user" | "assistant" | "system";
  content: string;
  modelSlug?: string;
  capability?: string;
  artifactName?: string;
  artifactLanguage?: string;
  isError?: boolean;
  pending?: boolean;
  feedback?: "up" | "down";
  _creationTime: number;
}

export function MessageBubble({
  message,
  isLastAssistant,
  onFeedback,
  onRegenerate,
  onSaveImage,
}: {
  message: ChatMessage;
  isLastAssistant?: boolean;
  onFeedback?: (id: string, feedback: "up" | "down" | "none") => void;
  onRegenerate?: () => void;
  onSaveImage?: (url: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const isUser = message.role === "user";
  const model = message.modelSlug ? getModelBySlug(message.modelSlug) : undefined;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const speak = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(
      message.content.replace(/```[\s\S]*?```/g, " code block ").slice(0, 1200),
    );
    utter.rate = 1.02;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  const capMeta =
    message.capability && message.capability in CAPABILITY_META
      ? CAPABILITY_META[message.capability as ModelCapability]
      : undefined;

  if (isUser) {
    return (
      <div className="animate-in-up flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[0.925rem] leading-relaxed text-primary-foreground shadow-bubble sm:max-w-[75%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </div>
    );
  }

  const imageUrls =
    message.artifactLanguage === "image"
      ? [...message.content.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+|data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+)\)/g)].map(
          (m) => m[1],
        )
      : [];

  // Images are rendered by the overlay below; keep prose (e.g. notes) only.
  const bodyContent =
    imageUrls.length > 0
      ? message.content.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim()
      : message.content;

  return (
    <div className="animate-in-up flex gap-3">
      <div
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/15 to-sky-400/15 text-primary",
          message.pending && "speaking-pulse",
        )}
      >
        <Sparkles className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">
            NovaNexus
          </span>
          {model && (
            <span className="text-xs text-muted-foreground">{model.name}</span>
          )}
          {capMeta && !message.pending && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              {capMeta.label}
            </Badge>
          )}
          {message.artifactName && message.artifactLanguage === "image" && (
            <Badge className="h-5 bg-fuchsia-500/15 px-1.5 text-[10px] text-fuchsia-700 dark:text-fuchsia-300">
              Image artifact
            </Badge>
          )}
          {message.artifactName && message.artifactLanguage === "video" && (
            <Badge className="h-5 bg-rose-500/15 px-1.5 text-[10px] text-rose-700 dark:text-rose-300">
              Video plan
            </Badge>
          )}
          {message.artifactName && !["image", "video"].includes(message.artifactLanguage ?? "") && (
            <Badge className="h-5 bg-cyan-500/15 px-1.5 text-[10px] text-cyan-700 dark:text-cyan-300">
              <FileText className="mr-1 size-3" />
              {message.artifactName}
            </Badge>
          )}
        </div>

        <div
          className={cn(
            "rounded-2xl rounded-tl-md border bg-card px-4 py-3 shadow-bubble",
            message.isError && "border-destructive/40 bg-destructive/5",
          )}
        >
          {message.isError && (
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-destructive">
              <AlertTriangle className="size-3.5" />
              Generation failed
            </div>
          )}
          {message.pending ? (
            <div className="flex items-center gap-1.5 py-1.5">
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="ml-2 text-xs text-muted-foreground">
                {capMeta ? `${capMeta.label} · ` : ""}
                {model ? model.name : "NovaNexus"} is thinking…
              </span>
            </div>
          ) : (
            <Markdown content={bodyContent} />
          )}
          {imageUrls.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {imageUrls.map((url, i) => (
                <div key={i} className="relative group/img">
                  <img
                    src={url}
                    alt="Generated"
                    className="max-h-72 rounded-xl border object-cover shadow-card"
                  />
                  {onSaveImage && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="absolute right-2 top-2 h-7 gap-1.5 rounded-full opacity-0 transition-opacity group-hover/img:opacity-100"
                      onClick={() => onSaveImage(url)}
                    >
                      <FolderPlus className="size-3.5" />
                      Save to files
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {!message.pending && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={copy}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={speak}
            >
              {speaking ? (
                <VolumeX className="size-3.5 text-primary" />
              ) : (
                <Volume2 className="size-3.5" />
              )}
              {speaking ? "Stop" : "Speak"}
            </Button>
            {onFeedback && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-7 w-7 rounded-lg p-0 text-muted-foreground hover:text-foreground",
                    message.feedback === "up" && "text-primary",
                  )}
                  title="Good response"
                  onClick={() => onFeedback(message._id, message.feedback === "up" ? "none" : "up")}
                >
                  <ThumbsUp className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-7 w-7 rounded-lg p-0 text-muted-foreground hover:text-foreground",
                    message.feedback === "down" && "text-destructive",
                  )}
                  title="Bad response"
                  onClick={() => onFeedback(message._id, message.feedback === "down" ? "none" : "down")}
                >
                  <ThumbsDown className="size-3.5" />
                </Button>
              </>
            )}
            {isLastAssistant && onRegenerate && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={onRegenerate}
              >
                <RefreshCw className="size-3.5" />
                Regenerate
              </Button>
            )}
            {message.artifactLanguage === "video" && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => {
                  const prompt = message.content.replace(/^.*?>\s*/s, "").replace(/\*[^*]*\*\s*$/s, "").trim();
                  navigator.clipboard.writeText(prompt).catch(() => {});
                }}
                title="Copy the cinematic prompt"
              >
                <Download className="size-3.5" />
                Copy prompt
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
