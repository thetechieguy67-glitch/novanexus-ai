import { memo, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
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
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-white/50">{lang}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            className={cn(
              "rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white",
              wrap && "bg-white/10 text-white",
            )}
            title="Toggle word wrap"
          >
            <WrapText className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={download}
            className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            title="Download snippet"
          >
            <Download className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={copy}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-white/50 transition-colors hover:bg-white/10 hover:text-white"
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
        components={{
          pre: ({ children }) => <>{children}</>,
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
