import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CAPABILITY_META } from "@/lib/models";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import {
  Download,
  FileCode2,
  FileText,
  Globe,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";

export interface WorkspaceFile {
  _id: Id<"workspaceFiles">;
  name: string;
  content: string;
  language?: string;
  conversationId?: Id<"conversations">;
  updatedAt: number;
}

function fileIcon(name: string) {
  if (name.endsWith(".html")) return Globe;
  if (/\.(png|jpe?g|webp|gif|svg)$/i.test(name)) return ImageIcon;
  if (/\.(ts|tsx|js|jsx|py|rb|go|rs|java|json|css|sh|sql|yml|yaml)$/i.test(name))
    return FileCode2;
  return FileText;
}

function download(file: WorkspaceFile) {
  const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
}

export function WorkspaceFiles({
  files,
  onDelete,
  activeConversationId,
}: {
  files: WorkspaceFile[];
  onDelete: (id: Id<"workspaceFiles">) => void;
  activeConversationId?: Id<"conversations">;
}) {
  const [preview, setPreview] = useState<WorkspaceFile | null>(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1.5 p-3">
          {files.length === 0 && (
            <div className="px-2 py-10 text-center">
              <FileText className="mx-auto size-8 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No files yet</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Ask NovaNexus with the <span className="font-medium text-foreground">Files</span>{" "}
                or <span className="font-medium text-foreground">Website</span> capability selected
                and anything it creates lands here.
              </p>
            </div>
          )}
          {files.map((f) => {
            const Icon = fileIcon(f.name);
            const active = activeConversationId && f.conversationId === activeConversationId;
            return (
              <button
                key={f._id}
                type="button"
                onClick={() => setPreview(f)}
                className="group flex w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-accent"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:text-foreground">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{f.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {(f.content.length / 1024).toFixed(1)} KB ·{" "}
                    {new Date(f.updatedAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
                {active && (
                  <Badge variant="secondary" className="h-4 px-1 text-[9px]">
                    chat
                  </Badge>
                )}
              </button>
            );
          })}
        </div>
      </ScrollArea>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              {preview && (() => { const Icon = fileIcon(preview.name); return <Icon className="size-4 text-primary" />; })()}
              {preview?.name}
              {preview?.language && (
                <Badge variant="secondary" className="text-[10px] uppercase">{preview.language}</Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {preview
                ? `${(preview.content.length / 1024).toFixed(1)} KB · updated ${new Date(preview.updatedAt).toLocaleString()}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <>
              <ScrollArea className="min-h-0 flex-1 rounded-xl border bg-muted/40">
                <pre className="whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed">
                  {preview.content}
                </pre>
              </ScrollArea>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => preview && download(preview)}
                >
                  <Download className="size-3.5" /> Download
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="gap-2"
                  onClick={() => {
                    if (preview) {
                      onDelete(preview._id);
                      setPreview(null);
                    }
                  }}
                >
                  <Trash2 className="size-3.5" /> Delete
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
