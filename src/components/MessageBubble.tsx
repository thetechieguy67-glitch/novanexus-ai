import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { NovaMark } from "@/components/NovaLogo";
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
  ShieldCheck,
  ShieldQuestion,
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

/** Seconds spent waiting, so a slow provider never looks like a frozen app. */
function Elapsed({ since }: { since: number }) {
  const [secs, setSecs] = useState(() => Math.max(0, Math.round((Date.now() - since) / 1000)));
  useEffect(() => {
    const id = setInterval(
      () => setSecs(Math.max(0, Math.round((Date.now() - since) / 1000))),
      1000,
    );
    return () => clearInterval(id);
  }, [since]);
  return (
    <span
      className="ml-auto font-mono text-[10px] tabular-nums text-muted-foreground/80"
      title="Waiting on the model"
    >
      {secs}s
    </span>
  );
}

export interface ClaimCheck {
  claim: string;
  verdict: "supported" | "partial" | "unsupported" | "unclear" | "no-source";
  evidence: string;
  explanation: string;
  sourceTitle: string | null;
  sourceUrl: string | null;
}
export interface Verification {
  claims: ClaimCheck[];
  note?: string;
  method?: string;
}

export function MessageBubble({
  message,
  isLastAssistant,
  onFeedback,
  onRegenerate,
  onSaveImage,
  onVerify,
  verifying,
  verification,
}: {
  message: ChatMessage;
  isLastAssistant?: boolean;
  onFeedback?: (id: string, feedback: "up" | "down" | "none") => void;
  onRegenerate?: () => void;
  onSaveImage?: (url: string) => void;
  onVerify?: () => void;
  verifying?: boolean;
  verification?: Verification | null;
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
        <div className="nova-user-bubble max-w-[85%] rounded-[20px] rounded-br-[7px] px-4 py-2.5 text-[0.93rem] leading-[1.65] shadow-bubble sm:max-w-[78%]">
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
    <div className="animate-in-up flex gap-3.5">
      <div className={cn("mt-0.5 shrink-0", message.pending && "speaking-pulse rounded-full")}>
        <NovaMark size={26} className={message.pending ? "opacity-90" : undefined} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="text-[0.86rem] font-semibold tracking-[-0.01em]">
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
            "py-0.5 text-[0.94rem] leading-[1.72]",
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
            <div className="flex items-center gap-1.5 py-2">
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="typing-dot size-2 rounded-full bg-primary/70" />
              <span className="ml-2 text-xs text-muted-foreground">
                {capMeta ? `${capMeta.label} · ` : ""}
                {model ? model.name : "NovaNexus"} is thinking…
              </span>
              <Elapsed since={message._creationTime} />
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

        {verification && (
          <div className="mt-2 rounded-xl border border-border bg-secondary/30 p-2.5">
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
              <ShieldQuestion className="size-3" /> Claim check · Wikipedia
            </p>
            {verification.note ? (
              <p className="text-[11px] leading-relaxed text-muted-foreground">{verification.note}</p>
            ) : (
              <ul className="space-y-1.5">
                {verification.claims.map((c, i) => (
                  <li key={i} className="text-[11px] leading-relaxed">
                    <span
                      className={
                        "mr-1.5 rounded px-1 py-0.5 text-[9.5px] font-medium uppercase tracking-wide " +
                        (c.verdict === "supported"
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : c.verdict === "partial" || c.verdict === "unclear"
                            ? "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                            : c.verdict === "unsupported"
                              ? "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                              : "bg-secondary text-muted-foreground")
                      }
                    >
                      {c.verdict.replace("-", " ")}
                    </span>
                    {c.claim}
                    {c.sourceUrl && (
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1 text-[10px] text-primary underline-offset-2 hover:underline"
                      >
                        {c.sourceTitle}
                      </a>
                    )}
                    {c.explanation && (
                      <span className="mt-0.5 block pl-1 text-[10.5px] text-muted-foreground">
                        {c.explanation}
                        {c.evidence ? ` “${c.evidence}”` : ""}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1.5 text-[10px] text-muted-foreground/70">
              Judged only against the linked Wikipedia extract. Absence of a source is not proof a claim
              is false.
            </p>
          </div>
        )}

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
            {onVerify && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={onVerify}
                disabled={verifying}
                title="Check the factual claims against Wikipedia"
              >
                <ShieldCheck className="size-3.5" />
                {verifying ? "Checking…" : "Verify"}
              </Button>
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
