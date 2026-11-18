import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { deleteMedia, getMedia, makeMediaId, putMedia } from "@/lib/mediaStore";
import { useMutation, useQuery } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  Save,
  Scissors,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

type Kind = "video" | "audio" | "image";

interface MediaItem {
  id: string;
  name: string;
  kind: Kind;
  url: string;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

interface Clip {
  id: string;
  mediaId: string;
  in: number;
  out: number;
  speed: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  chroma: boolean;
}

interface Sub {
  id: string;
  text: string;
  start: number;
  end: number;
}

interface TimelineItem extends Clip {
  start: number;
  dur: number;
}

const ASPECTS = {
  "16:9": { w: 1280, h: 720, label: "Landscape" },
  "9:16": { w: 720, h: 1280, label: "Portrait" },
  "1:1": { w: 720, h: 720, label: "Square" },
} as const;
type Aspect = keyof typeof ASPECTS;

const rnd = () => Math.random().toString(36).slice(2, 9);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function VideoEditor() {
  const projects = useQuery(api.library.listVideoProjects);
  const saveProjectMut = useMutation(api.library.saveVideoProject);
  const deleteProjectMut = useMutation(api.library.deleteVideoProject);

  const [name, setName] = useState("Untitled edit");
  const [projectId, setProjectId] = useState<Id<"videoProjects"> | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [aspect, setAspect] = useState<Aspect>("16:9");
  const [selected, setSelected] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [thumb, setThumb] = useState<string | undefined>(undefined);
  const [subDraft, setSubDraft] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const elsRef = useRef<Map<string, HTMLMediaElement>>(new Map());
  const imgsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const ctxRef = useRef<AudioContext | null>(null);
  const gainsRef = useRef<Map<string, GainNode>>(new Map());
  const destRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);
  const tRef = useRef(0);
  const playingRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timelineRef = useRef<TimelineItem[]>([]);
  const subsRef = useRef<Sub[]>([]);
  const clipsRef = useRef<Clip[]>([]);
  const mediaRef = useRef<MediaItem[]>([]);

  const timeline = useMemo<TimelineItem[]>(() => {
    let cursor = 0;
    return clips.map((c) => {
      const dur = Math.max(0.1, (c.out - c.in) / Math.max(0.25, c.speed));
      const item: TimelineItem = { ...c, start: cursor, dur };
      cursor += dur;
      return item;
    });
  }, [clips]);

  const total = timeline.reduce((sum, c) => sum + c.dur, 0);
  const activeClip = timeline.find((c) => t >= c.start && t < c.start + c.dur) ?? null;

  useEffect(() => {
    timelineRef.current = timeline;
  }, [timeline]);
  useEffect(() => {
    subsRef.current = subs;
  }, [subs]);
  useEffect(() => {
    clipsRef.current = clips;
  }, [clips]);
  useEffect(() => {
    mediaRef.current = media;
  }, [media]);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const ensureAudio = useCallback(() => {
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        const ctx = new Ctor();
        ctxRef.current = ctx;
        destRef.current = ctx.createMediaStreamDestination();
      }
    }
    return ctxRef.current;
  }, []);

  const getElement = useCallback(
    (item: MediaItem): HTMLMediaElement | HTMLImageElement | null => {
      if (item.kind === "image") {
        if (!imgsRef.current.has(item.id)) {
          const img = new Image();
          img.src = item.url;
          imgsRef.current.set(item.id, img);
        }
        return imgsRef.current.get(item.id) ?? null;
      }
      let el = elsRef.current.get(item.id);
      if (!el) {
        el = item.kind === "audio" ? new Audio(item.url) : document.createElement("video");
        el.src = item.url;
        el.preload = "auto";
        el.muted = false;
        (el as HTMLVideoElement).playsInline = true;
        // Audio graph: one source per element, one gain per element.
        const ctx = ensureAudio();
        if (ctx) {
          try {
            const src = ctx.createMediaElementSource(el);
            const gain = ctx.createGain();
            src.connect(gain);
            gain.connect(ctx.destination);
            gainsRef.current.set(item.id, gain);
          } catch {
            /* element already wired (or CORS) — audio still plays natively */
          }
        }
        elsRef.current.set(item.id, el);
      }
      return el;
    },
    [ensureAudio],
  );

  /** Draws a source element into the canvas with cover-fit, alpha and chroma key. */
  const paint = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      el: HTMLVideoElement | HTMLImageElement,
      w: number,
      h: number,
      alpha: number,
      chroma: boolean,
    ) => {
      const sw = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
      const sh = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
      if (!sw || !sh) return;
      const scale = Math.max(w / sw, h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      if (!chroma) {
        ctx.drawImage(el, dx, dy, dw, dh);
        ctx.restore();
        return;
      }
      // Green-screen removal on a working canvas at the project resolution.
      const work = document.createElement("canvas");
      work.width = w;
      work.height = h;
      const wctx = work.getContext("2d");
      if (!wctx) {
        ctx.drawImage(el, dx, dy, dw, dh);
        ctx.restore();
        return;
      }
      wctx.drawImage(el, dx, dy, dw, dh);
      const frame = wctx.getImageData(0, 0, w, h);
      const d = frame.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        if (g > 90 && g > r * 1.18 && g > b * 1.18) d[i + 3] = 0;
      }
      wctx.putImageData(frame, 0, 0);
      ctx.drawImage(work, 0, 0);
      ctx.restore();
    },
    [],
  );

  const draw = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { w, h } = ASPECTS[aspect];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);

      const items = timelineRef.current;
      const activeIndex = items.findIndex((c) => time >= c.start && time < c.start + c.dur);
      if (activeIndex >= 0) {
        const clip = items[activeIndex];
        const item = mediaRef.current.find((m) => m.id === clip.mediaId);
        const prev = items[activeIndex - 1];
        const prevItem = prev ? mediaRef.current.find((m) => m.id === prev.mediaId) : undefined;
        const local = time - clip.start;
        const fade = clip.fadeIn > 0 ? clamp(local / clip.fadeIn, 0, 1) : 1;

        // Crossfade: draw the outgoing clip's last frame underneath.
        if (prev && prevItem && clip.fadeIn > 0 && fade < 1) {
          const prevEl = getElement(prevItem);
          if (prevEl && (prevEl instanceof HTMLImageElement || prevEl instanceof HTMLVideoElement)) {
            paint(ctx, prevEl, w, h, 1, prev.chroma);
          }
        }
        if (item) {
          const el = getElement(item);
          if (el && (el instanceof HTMLImageElement || el instanceof HTMLVideoElement)) {
            let alpha = fade * (clip.fadeOut > 0 ? clamp((clip.dur - local) / clip.fadeOut, 0, 1) : 1);
            if (prev && prevItem && clip.fadeIn > 0 && fade < 1) alpha = fade;
            paint(ctx, el, w, h, alpha, clip.chroma);
          }
        }
      }

      // Subtitles.
      const sub = subsRef.current.find((s) => time >= s.start && time <= s.end);
      if (sub) {
        const size = Math.round(w / 26);
        ctx.save();
        ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        const maxWidth = w * 0.86;
        const words = sub.text.split(/\s+/);
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          const test = line ? line + " " + word : word;
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        const lineHeight = size * 1.25;
        lines.forEach((text, i) => {
          const y = h - h * 0.06 - (lines.length - 1 - i) * lineHeight;
          ctx.lineWidth = size * 0.28;
          ctx.strokeStyle = "rgba(0,0,0,0.75)";
          ctx.strokeText(text, w / 2, y, maxWidth);
          ctx.fillStyle = "#fff";
          ctx.fillText(text, w / 2, y, maxWidth);
        });
        ctx.restore();
      }
    },
    [aspect, getElement, paint],
  );

  /** Keeps each element in sync with the playhead and the active clip. */
  const sync = useCallback(
    (time: number, isPlaying: boolean) => {
      const items = timelineRef.current;
      const activeIndex = items.findIndex((c) => time >= c.start && time < c.start + c.dur);
      for (const [id, el] of elsRef.current) {
        const isActive = activeIndex >= 0 && items[activeIndex].mediaId === id;
        if (!isActive) {
          if (!el.paused) el.pause();
          continue;
        }
        const clip = items[activeIndex];
        const item = mediaRef.current.find((m) => m.id === clip.mediaId);
        if (!item || item.kind === "audio") continue;
        const want = clamp(clip.in + (time - clip.start) * clip.speed, 0, Math.max(0, item.duration - 0.05));
        if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
        el.playbackRate = clamp(clip.speed, 0.25, 4);
        if (isPlaying && el.paused) void el.play().catch(() => undefined);
      }
      const gainId = activeIndex >= 0 ? items[activeIndex].mediaId : null;
      for (const [id, gain] of gainsRef.current) {
        const item = mediaRef.current.find((m) => m.id === id);
        const active = id === gainId;
        const clipVolume = active && activeIndex >= 0 ? items[activeIndex].volume : 0;
        gain.gain.value = item?.kind === "audio" && !active ? 0 : clipVolume;
      }
      // Audio-only clips are driven like videos, without a frame.
      if (activeIndex >= 0) {
        const clip = items[activeIndex];
        const item = mediaRef.current.find((m) => m.id === clip.mediaId);
        if (item?.kind === "audio") {
          const el = elsRef.current.get(item.id) as HTMLAudioElement | undefined;
          if (el) {
            const want = clamp(clip.in + (time - clip.start) * clip.speed, 0, item.duration);
            if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
            el.playbackRate = clamp(clip.speed, 0.25, 4);
            if (isPlaying && el.paused) void el.play().catch(() => undefined);
          }
        }
      }
    },
    [],
  );

  const loop = useCallback(
    (now: number) => {
      const dt = lastRef.current ? (now - lastRef.current) / 1000 : 0;
      lastRef.current = now;
      const next = tRef.current + dt;
      const end = timelineRef.current.reduce((s, c) => s + c.dur, 0);
      if (next >= end) {
        tRef.current = end;
        setT(end);
        draw(end - 0.001);
        setPlaying(false);
        playingRef.current = false;
        for (const el of elsRef.current.values()) el.pause();
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
        return;
      }
      tRef.current = next;
      setT(next);
      sync(next, true);
      draw(next);
      if (recorderRef.current?.state === "recording") setProgress(end ? next / end : 0);
      rafRef.current = requestAnimationFrame(loop);
    },
    [draw, sync],
  );

  const play = useCallback(() => {
    if (timelineRef.current.length === 0) {
      toast.error("Add a clip to the timeline first.");
      return;
    }
    const ctx = ensureAudio();
    void ctx?.resume();
    setPlaying(true);
    playingRef.current = true;
    lastRef.current = 0;
    if (tRef.current >= total) {
      tRef.current = 0;
      setT(0);
    }
    rafRef.current = requestAnimationFrame(loop);
  }, [ensureAudio, loop, total]);

  const pause = useCallback(() => {
    setPlaying(false);
    playingRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    for (const el of elsRef.current.values()) el.pause();
  }, []);

  const seek = useCallback(
    (time: number) => {
      const clamped = clamp(time, 0, Math.max(0, total));
      tRef.current = clamped;
      setT(clamped);
      sync(clamped, false);
      draw(clamped);
    },
    [draw, sync, total],
  );

  useEffect(() => {
    draw(tRef.current);
  }, [aspect, draw]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      for (const el of elsRef.current.values()) {
        el.pause();
        el.src = "";
      }
      for (const item of mediaRef.current) URL.revokeObjectURL(item.url);
      void ctxRef.current?.close();
      recorderRef.current?.stop();
    },
    [],
  );

  async function importFiles(files: FileList | null) {
    if (!files) return;
    const added: MediaItem[] = [];
    for (const file of Array.from(files)) {
      const kind: Kind = file.type.startsWith("video")
        ? "video"
        : file.type.startsWith("audio")
          ? "audio"
          : file.type.startsWith("image")
            ? "image"
            : "video";
      if (file.type && !file.type.startsWith("video") && !file.type.startsWith("audio") && !file.type.startsWith("image")) {
        continue;
      }
      const id = makeMediaId();
      try {
        await putMedia(id, file);
      } catch {
        toast.error("Could not cache that file locally (storage blocked)");
      }
      const url = URL.createObjectURL(file);
      if (kind === "image") {
        const src = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => resolve({ w: 0, h: 0 });
          img.src = url;
        });
        added.push({ id, name: file.name, kind, url, duration: 5, width: src.w, height: src.h, hasAudio: false });
      } else {
        const meta = await new Promise<{ duration: number; w: number; h: number; audio: boolean }>((resolve) => {
          const el = document.createElement(kind === "audio" ? "audio" : "video");
          el.preload = "metadata";
          el.src = url;
          el.onloadedmetadata = () =>
            resolve({
              duration: Number.isFinite(el.duration) ? el.duration : 0,
              w: (el as HTMLVideoElement).videoWidth ?? 0,
              h: (el as HTMLVideoElement).videoHeight ?? 0,
              audio: kind === "video",
            });
          el.onerror = () => resolve({ duration: 0, w: 0, h: 0, audio: false });
        });
        added.push({
          id,
          name: file.name,
          kind,
          url,
          duration: meta.duration,
          width: meta.w,
          height: meta.h,
          hasAudio: meta.audio,
        });
      }
    }
    if (added.length === 0) {
      toast.error("Unsupported file type.");
      return;
    }
    setMedia((prev) => [...prev, ...added]);
    setClips((prev) => [
      ...prev,
      ...added.map((m) => ({
        id: rnd(),
        mediaId: m.id,
        in: 0,
        out: m.duration || 5,
        speed: 1,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        chroma: false,
      })),
    ]);
    toast.success(`${added.length} item${added.length > 1 ? "s" : ""} added`);
  }

  function splitAtPlayhead() {
    const clip = timeline.find((c) => t > c.start + 0.05 && t < c.start + c.dur - 0.05);
    if (!clip) {
      toast.error("Move the playhead inside a clip to split it.");
      return;
    }
    const offset = t - clip.start;
    const cutIn = clip.in + offset * clip.speed;
    setClips((prev) =>
      prev.flatMap((c) =>
        c.id === clip.id
          ? [
              { ...c, out: cutIn },
              { ...c, id: rnd(), in: cutIn },
            ]
          : [c],
      ),
    );
    toast.success("Clip split");
  }

  function moveClip(id: string, dir: -1 | 1) {
    setClips((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  }

  async function save() {
    if (clips.length === 0) {
      toast.error("Nothing to save yet.");
      return;
    }
    try {
      const id = await saveProjectMut({
        id: projectId ?? undefined,
        name,
        aspect,
        duration: total,
        thumbnail: thumb,
        timeline: JSON.stringify({
          media: media.map((m) => ({
            id: m.id,
            name: m.name,
            kind: m.kind,
            duration: m.duration,
            width: m.width,
            height: m.height,
            hasAudio: m.hasAudio,
          })),
          clips,
          subs,
        }),
      });
      setProjectId(id as Id<"videoProjects">);
      toast.success("Project saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save project");
    }
  }

  async function loadProject(p: NonNullable<typeof projects>[number]) {
    try {
      const parsed = JSON.parse(p.timeline) as {
        media: Omit<MediaItem, "url">[];
        clips: Clip[];
        subs: Sub[];
      };
      const restored: MediaItem[] = [];
      for (const m of parsed.media) {
        const blob = await getMedia(m.id).catch(() => null);
        if (!blob) continue;
        restored.push({ ...m, url: URL.createObjectURL(blob) });
      }
      setMedia(restored);
      setClips(parsed.clips);
      setSubs(parsed.subs ?? []);
      setName(p.name);
      setAspect((p.aspect as Aspect) ?? "16:9");
      setThumb(p.thumbnail);
      setProjectId(p._id);
      setT(0);
      setSelected(null);
      const missing = parsed.media.length - restored.length;
      toast.success(
        missing > 0
          ? `Loaded — ${missing} source file(s) missing on this device`
          : "Project loaded",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load project");
    }
  }

  function captureThumb() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement("canvas");
    out.width = 480;
    out.height = Math.round((480 * canvas.height) / canvas.width);
    out.getContext("2d")?.drawImage(canvas, 0, 0, out.width, out.height);
    setThumb(out.toDataURL("image/jpeg", 0.55));
    toast.success("Thumbnail captured");
  }

  async function exportVideo() {
    if (timeline.length === 0) {
      toast.error("Nothing to export.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = ensureAudio();
    if (ctx && destRef.current) {
      for (const [id, gain] of gainsRef.current) {
        const item = media.find((m) => m.id === id);
        if (item) gain.connect(destRef.current);
      }
    }
    const stream = canvas.captureStream(30);
    if (destRef.current) {
      for (const track of destRef.current.stream.getAudioTracks()) stream.addTrack(track);
    }
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    const mime = candidates.find((c) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) ?? "";
    if (!mime) {
      setError("This browser cannot record canvas video (MediaRecorder unsupported).");
      return;
    }
    try {
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
      recorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name.replace(/[^\w-]+/g, "-") || "nova-edit"}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setRecording(false);
        setProgress(0);
        toast.success(`Exported ${(blob.size / 1_048_576).toFixed(1)} MB (WebM)`);
      };
      setRecording(true);
      setError("");
      seek(0);
      rec.start(250);
      play();
    } catch (e) {
      setRecording(false);
      setError(e instanceof Error ? e.message : "Export failed");
    }
  }

  const selectedClip = clips.find((c) => c.id === selected) ?? null;
  const selectedTimeline = timeline.find((c) => c.id === selected) ?? null;

  function patchClip(patch: Partial<Clip>) {
    if (!selected) return;
    setClips((prev) => prev.map((c) => (c.id === selected ? { ...c, ...patch } : c)));
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Nexus Video Editor"
        title="Multi-track editing, in your browser"
        subtitle="Import footage, trim, split, reorder, crossfade, key out green, add subtitles and mix volume, then export. Rendering and encoding happen locally with canvas, WebAudio and MediaRecorder — nothing is uploaded."
        icon={Clapperboard}
        actions={
          <>
            <Badge tone={recording ? "warn" : "live"}>
              {recording ? `recording ${Math.round(progress * 100)}%` : `${total.toFixed(1)}s timeline`}
            </Badge>
            <NeonButton variant="ghost" onClick={() => void save()} disabled={clips.length === 0}>
              <Save className="size-3.5" /> Save
            </NeonButton>
          </>
        }
      />

      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 py-5 sm:px-6">
        {error && <ErrorNote message={error} />}

        <div className="grid gap-4 xl:grid-cols-[240px_1fr_280px]">
          {/* Media bin + projects */}
          <div className="order-2 space-y-3 xl:order-1">
            <Panel title="Media" hint={`${media.length}`}>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="video/*,audio/*,image/*"
                className="hidden"
                onChange={(e) => void importFiles(e.target.files)}
              />
              <NeonButton className="w-full" onClick={() => fileRef.current?.click()}>
                <Plus className="size-3.5" /> Import media
              </NeonButton>
              <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {media.length === 0 && (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Video, audio or images. Files are cached in this browser; project structure syncs to
                    your account.
                  </p>
                )}
                {media.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/30 px-2 py-1.5"
                  >
                    {m.kind === "video" ? (
                      <Film className="size-3 shrink-0 text-primary" />
                    ) : m.kind === "audio" ? (
                      <Volume2 className="size-3 shrink-0 text-primary" />
                    ) : (
                      <ImageIcon className="size-3 shrink-0 text-primary" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[10.5px]">{m.name}</span>
                    <span className="shrink-0 font-mono text-[9px] text-muted-foreground">
                      {m.duration.toFixed(1)}s
                    </span>
                    <button
                      onClick={() => {
                        setClips((prev) => [
                          ...prev,
                          {
                            id: rnd(),
                            mediaId: m.id,
                            in: 0,
                            out: m.duration || 5,
                            speed: 1,
                            volume: 1,
                            fadeIn: 0,
                            fadeOut: 0,
                            chroma: false,
                          },
                        ]);
                      }}
                      className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-primary"
                      title="Add to timeline"
                    >
                      <Plus className="size-3" />
                    </button>
                    <button
                      onClick={() => {
                        setMedia((prev) => prev.filter((x) => x.id !== m.id));
                        setClips((prev) => prev.filter((c) => c.mediaId !== m.id));
                        URL.revokeObjectURL(m.url);
                        void deleteMedia(m.id).catch(() => undefined);
                        elsRef.current.delete(m.id);
                        imgsRef.current.delete(m.id);
                      }}
                      className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive"
                      title="Remove from project"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Projects" hint={projects?.length ? `${projects.length}` : undefined}>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {projects?.length === 0 && <p className="text-[11px] text-muted-foreground">No saved edits.</p>}
                {projects?.map((p) => (
                  <div key={p._id} className="group flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/30 px-2 py-1.5">
                    {p.thumbnail ? (
                      <img src={p.thumbnail} alt="" className="size-8 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="flex size-8 shrink-0 items-center justify-center rounded bg-secondary">
                        <Film className="size-3.5 text-muted-foreground" />
                      </span>
                    )}
                    <button onClick={() => void loadProject(p)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-[10.5px] font-medium">{p.name}</span>
                      <span className="block text-[9px] text-muted-foreground">
                        {p.aspect} · {p.duration.toFixed(1)}s
                      </span>
                    </button>
                    <button
                      onClick={() => void deleteProjectMut({ id: p._id })}
                      className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                      aria-label="Delete project"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          {/* Preview + transport */}
          <div className="order-1 space-y-3 xl:order-2">
            <Panel>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass + " max-w-52 py-1.5"}
                  placeholder="Project name"
                />
                <select
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value as Aspect)}
                  className={inputClass + " max-w-32 py-1.5"}
                >
                  {(Object.keys(ASPECTS) as Aspect[]).map((a) => (
                    <option key={a} value={a}>
                      {a} · {ASPECTS[a].label}
                    </option>
                  ))}
                </select>
                <div className="ml-auto flex items-center gap-1.5">
                  <NeonButton variant="ghost" onClick={captureThumb}>
                    <ImageIcon className="size-3.5" /> Thumbnail
                  </NeonButton>
                  <NeonButton onClick={() => void exportVideo()} loading={recording} disabled={clips.length === 0}>
                    <Download className="size-3.5" /> Export WebM
                  </NeonButton>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-black p-2">
                <canvas
                  ref={canvasRef}
                  width={ASPECTS[aspect].w}
                  height={ASPECTS[aspect].h}
                  className="mx-auto block h-auto max-h-[52vh] w-auto max-w-full rounded-lg"
                />
              </div>

              <div className="mt-2 flex items-center gap-2">
                <button
                  onClick={() => (playing ? pause() : play())}
                  className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand-blue)] to-[var(--brand-violet)] text-white"
                  aria-label={playing ? "Pause" : "Play"}
                >
                  {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                </button>
                <button
                  onClick={splitAtPlayhead}
                  className="flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
                  title="Split at playhead"
                >
                  <Scissors className="size-4" />
                </button>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {t.toFixed(2)}s / {total.toFixed(2)}s
                </span>
                {recording && (
                  <span className="ml-auto flex items-center gap-1.5 text-[11px] text-rose-500">
                    <span className="size-1.5 animate-pulse rounded-full bg-rose-500" /> real-time export
                  </span>
                )}
              </div>
            </Panel>

            {/* Timeline */}
            <Panel title="Timeline" hint="click to seek · blocks are real clip lengths">
              <div className="mb-1.5 flex min-w-0 items-center gap-1 overflow-x-auto pb-1">
                {timeline.length === 0 && (
                  <p className="py-6 text-[11px] text-muted-foreground">
                    Import media and add clips — the timeline is built from actual source durations.
                  </p>
                )}
                {timeline.map((c) => {
                  const item = media.find((m) => m.id === c.mediaId);
                  const widthPct = total > 0 ? (c.dur / total) * 100 : 0;
                  return (
                    <div
                      key={c.id}
                      style={{ width: `${Math.max(6, widthPct)}%` }}
                      className={
                        "group relative min-w-[64px] shrink-0 cursor-pointer rounded-lg border p-1.5 transition-colors " +
                        (selected === c.id
                          ? "border-primary/60 bg-primary/10"
                          : "border-border/70 bg-secondary/40")
                      }
                      onClick={() => {
                        setSelected(c.id);
                        seek(c.start + c.dur / 2);
                      }}
                    >
                      <span className="block truncate text-[10px] font-medium">
                        {c.chroma ? "🟩 " : ""}
                        {item?.name ?? "clip"}
                      </span>
                      <span className="block truncate font-mono text-[9px] text-muted-foreground">
                        {c.dur.toFixed(1)}s · {c.speed}×
                      </span>
                      <div className="mt-1 flex items-center gap-0.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            moveClip(c.id, -1);
                          }}
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                          aria-label="Move left"
                        >
                          <ChevronLeft className="size-2.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            moveClip(c.id, 1);
                          }}
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                          aria-label="Move right"
                        >
                          <ChevronRight className="size-2.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setClips((prev) => prev.filter((x) => x.id !== c.id));
                            if (selected === c.id) setSelected(null);
                          }}
                          className="ml-auto rounded p-0.5 text-muted-foreground hover:text-destructive"
                          aria-label="Delete clip"
                        >
                          <Trash2 className="size-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0.01, total)}
                step={0.01}
                value={t}
                onChange={(e) => seek(Number(e.target.value))}
                className="w-full accent-[var(--brand-violet)]"
              />

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  value={subDraft}
                  onChange={(e) => setSubDraft(e.target.value)}
                  placeholder="Subtitle text at the playhead…"
                  className={inputClass + " max-w-64 py-1.5"}
                />
                <NeonButton
                  variant="ghost"
                  disabled={!subDraft.trim()}
                  onClick={() => {
                    setSubs((prev) => [
                      ...prev,
                      { id: rnd(), text: subDraft.trim(), start: t, end: Math.min(total, t + 3) },
                    ]);
                    setSubDraft("");
                  }}
                >
                  <Plus className="size-3.5" /> Add subtitle
                </NeonButton>
                {subs.length > 0 && (
                  <button
                    onClick={() => setSubs([])}
                    className="text-[10px] text-muted-foreground hover:text-destructive"
                  >
                    clear all
                  </button>
                )}
              </div>

              {subs.length > 0 && (
                <div className="mt-2 max-h-32 space-y-1 overflow-y-auto pr-1">
                  {subs.map((s) => (
                    <div key={s.id} className="flex items-center gap-1.5 rounded border border-border/60 bg-secondary/30 px-2 py-1">
                      <input
                        type="number"
                        step={0.1}
                        value={Number(s.start.toFixed(2))}
                        onChange={(e) =>
                          setSubs((prev) =>
                            prev.map((x) => (x.id === s.id ? { ...x, start: Number(e.target.value) } : x)),
                          )
                        }
                        className="w-14 rounded bg-transparent font-mono text-[10px] outline-none"
                      />
                      <input
                        type="number"
                        step={0.1}
                        value={Number(s.end.toFixed(2))}
                        onChange={(e) =>
                          setSubs((prev) =>
                            prev.map((x) => (x.id === s.id ? { ...x, end: Number(e.target.value) } : x)),
                          )
                        }
                        className="w-14 rounded bg-transparent font-mono text-[10px] outline-none"
                      />
                      <input
                        value={s.text}
                        onChange={(e) =>
                          setSubs((prev) =>
                            prev.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)),
                          )
                        }
                        className="min-w-0 flex-1 rounded bg-transparent text-[10.5px] outline-none"
                      />
                      <button
                        onClick={() => setSubs((prev) => prev.filter((x) => x.id !== s.id))}
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Delete subtitle"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* Inspector */}
          <div className="order-3 space-y-3">
            <Panel title="Clip inspector" hint={selectedClip ? "" : "select a clip"}>
              {!selectedClip || !selectedTimeline ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Select a clip in the timeline to trim it, change speed, set fades, apply a green-screen key
                  or mix its volume.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="In (s)">
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={selectedClip.out - 0.1}
                        value={Number(selectedClip.in.toFixed(2))}
                        onChange={(e) => patchClip({ in: clamp(Number(e.target.value), 0, selectedClip.out - 0.1) })}
                        className={inputClass + " py-1"}
                      />
                    </Field>
                    <Field label="Out (s)">
                      <input
                        type="number"
                        step={0.05}
                        value={Number(selectedClip.out.toFixed(2))}
                        onChange={(e) => patchClip({ out: Math.max(selectedClip.in + 0.1, Number(e.target.value)) })}
                        className={inputClass + " py-1"}
                      />
                    </Field>
                  </div>

                  <Field label={`Speed ${selectedClip.speed.toFixed(2)}×`}>
                    <input
                      type="range"
                      min={0.25}
                      max={4}
                      step={0.05}
                      value={selectedClip.speed}
                      onChange={(e) => patchClip({ speed: Number(e.target.value) })}
                      className="w-full accent-[var(--brand-violet)]"
                    />
                  </Field>
                  <Field label={`Volume ${Math.round(selectedClip.volume * 100)}%`}>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedClip.volume}
                      onChange={(e) => patchClip({ volume: Number(e.target.value) })}
                      className="w-full accent-[var(--brand-violet)]"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Fade in (s)">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        value={selectedClip.fadeIn}
                        onChange={(e) => patchClip({ fadeIn: clamp(Number(e.target.value), 0, selectedTimeline.dur) })}
                        className={inputClass + " py-1"}
                      />
                    </Field>
                    <Field label="Fade out (s)">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        value={selectedClip.fadeOut}
                        onChange={(e) => patchClip({ fadeOut: clamp(Number(e.target.value), 0, selectedTimeline.dur) })}
                        className={inputClass + " py-1"}
                      />
                    </Field>
                  </div>
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border/70 bg-secondary/30 px-2 py-1.5 text-[10.5px]">
                    <input
                      type="checkbox"
                      checked={selectedClip.chroma}
                      onChange={(e) => patchClip({ chroma: e.target.checked })}
                      className="mt-0.5 size-3.5 accent-[var(--brand-violet)]"
                    />
                    <span>
                      <span className="block font-medium">Green-screen key</span>
                      <span className="block text-muted-foreground">
                        Removes saturated green per frame. Works on the preview and the export.
                      </span>
                    </span>
                  </label>
                  <NeonButton variant="ghost" className="w-full" onClick={() => setError("")}>
                    <Wand2 className="size-3.5" /> Trim uses source seconds
                  </NeonButton>
                </div>
              )}
            </Panel>

            <Panel title="What this editor does not do">
              <ul className="space-y-1 text-[10.5px] leading-relaxed text-muted-foreground">
                <li>· Exports WebM (VP9/Opus). MP4/H.264 needs FFmpeg.wasm or a server encoder.</li>
                <li>· No stabilisation, background removal or object tracking — those need CV models.</li>
                <li>· Keyframes, colour wheels and audio ducking are not implemented.</li>
                <li>· Export runs in real time: a 60 s cut takes about 60 s.</li>
                <li>· Footage stays in this browser; project structure syncs to your account.</li>
              </ul>
            </Panel>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
