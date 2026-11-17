import { memo, useMemo, useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy, Download, WrapText } from "lucide-react";
import { cn } from "@/lib/utils";

/** Copy-to-clipboard code block frame used by the Markdown renderer. */
function CodeBlock({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(false);

  const raw = useMemo(() => {
    // Extract raw text from children for copy/download.
    const extract = (node: React.ReactNode): string => {
      if (typeof node === "string") return node;
      if (Array.isArray(node)) return node.map(extract).join("");
      if (node && typeof node === "object" && "props" in node) {
        return extract((node as { props?: { children?: React.ReactNode } }).props?.children);
      }
      return "";
    };
    return extract(children).replace(/\n$/, "");
  }, [children]);

  const lang = /language-(\w+)/.exec(className ?? "")?.[1] ?? "text";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const download = () => {
    const ext = lang === "text" ? "txt" : lang;
    const blob = new Blob([raw], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `novanexus-snippet.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="nova-codeblock my-3">
      <div className="code-chrome flex items-center justify-between px-3 py-1.5">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground/80">
          {lang}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            className={cn("code-action rounded-md p-1.5 transition-colors", wrap && "bg-foreground/10")}
            title="Toggle word wrap"
          >
            <WrapText className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={download}
            className="code-action rounded-md p-1.5 transition-colors"
            title="Download snippet"
          >
            <Download className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={copy}
            className="code-action flex items-center gap-1 rounded-md px-2 py-1.5 text-[10.5px] transition-colors"
            title="Copy code"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre className={cn("overflow-x-auto p-4", wrap && "whitespace-pre-wrap break-words")}>
        {children}
      </pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="nova-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        // Generated images come back from the model APIs as base64 data URLs,
        // which react-markdown's default transform strips (it only allows
        // http/https/etc.), leaving a broken image. Allow inline images only.
        urlTransform={(url) =>
          /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(url)
            ? url
            : defaultUrlTransform(url)
        }
        components={{
          pre: ({ children }) => <>{children}</>,
          img: ({ src, alt }) => (
            <img
              src={typeof src === "string" ? src : undefined}
              alt={alt ?? "generated image"}
              loading="lazy"
              className="my-3 max-w-full rounded-xl border border-border shadow-sm"
            />
          ),
          code: (props) => {
            const { className, children } = props as { className?: string; children?: React.ReactNode };
            const isBlock = /language-/.test(className ?? "") || String(children).includes("\n");
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return <code className={className}>{children}</code>;
          },
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
