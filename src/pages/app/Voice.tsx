import { api } from "@/convex/_generated/api";
import { useAction } from "convex/react";
import { Languages, Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "./AppShell";
import { Badge, Empty, ErrorNote, Field, inputClass, NeonButton, PageHeader, Panel } from "./kit";

/* Minimal Web Speech typings — not in lib.dom for the webkit-prefixed API. */
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SpeechResultEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface SpeechResultEventLike {
  resultIndex: number;
  results: {
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string };
  }[];
}
type Constructor = new () => SpeechRecognitionLike;

const LANGS = [
  { id: "en-US", label: "English (US)" },
  { id: "en-GB", label: "English (UK)" },
  { id: "hi-IN", label: "हिन्दी" },
  { id: "es-ES", label: "Español" },
  { id: "fr-FR", label: "Français" },
  { id: "de-DE", label: "Deutsch" },
  { id: "ja-JP", label: "日本語" },
  { id: "ar-SA", label: "العربية" },
];

export default function Voice() {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState("en-US");
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState("Hindi");
  const [translateSource, setTranslateSource] = useState("");
  const [translated, setTranslated] = useState("");

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const ask = useAction(api.assist.ask);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: Constructor;
      webkitSpeechRecognition?: Constructor;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
      }
      setTranscript(text);
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted") toast.error("Microphone error: " + e.error);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    return () => {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    };
  }, [lang]);

  const speak = useCallback(
    (text: string) => {
      if (!speakReplies || !("speechSynthesis" in window)) return;
      const utter = new SpeechSynthesisUtterance(text.replace(/[#*_`>]/g, "").slice(0, 1200));
      utter.lang = lang;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    },
    [lang, speakReplies],
  );

  function toggleListen() {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      setListening(false);
      return;
    }
    setTranscript("");
    setReply("");
    setError("");
    try {
      rec.lang = lang;
      rec.start();
      setListening(true);
    } catch {
      toast.error("Could not start the microphone.");
    }
  }

  async function respond() {
    const said = transcript.trim();
    if (!said) {
      toast.error("Say something or type a question first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const out = await ask({
        system:
          "You are NovaNexus in live voice mode. Answer in 2–5 short spoken sentences: no markdown, no lists, no code. " +
          "Be warm, direct and conversational. Reply in the language of the user's input unless asked otherwise.",
        messages: [{ role: "user", content: said }],
        maxTokens: 500,
        temperature: 0.7,
      });
      setReply(out);
      speak(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Voice request failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function translate() {
    const text = translateSource.trim();
    if (!text) {
      toast.error("Paste or dictate text to translate.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const out = await ask({
        system:
          "You are a translator. Translate the user's text into the requested target language. Reply with the translation only — " +
          "no notes, no transliteration unless the target script requires it. Preserve formatting.",
        messages: [{ role: "user", content: `Target language: ${target}\n\n${text}` }],
        maxTokens: 1200,
        temperature: 0.2,
      });
      setTranslated(out);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Translation failed";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Voice"
        title="Live voice chat"
        subtitle="Speech recognition and speech synthesis run in your browser (Chrome, Edge, Safari). Nothing is recorded or stored — transcripts stay in this tab."
        icon={Mic}
        actions={
          <Badge tone={supported ? "live" : "warn"}>
            {supported ? "Browser speech ready" : "Not supported here"}
          </Badge>
        }
      />

      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:px-8 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel
            title="Talk to NovaNexus"
            actions={
              <button
                onClick={() => setSpeakReplies((v) => !v)}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground"
              >
                {speakReplies ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                {speakReplies ? "Speak replies" : "Muted"}
              </button>
            }
          >
            {!supported ? (
              <ErrorNote message="This browser has no Web Speech API. Use Chrome, Edge or Safari — or type in the Chat module instead." />
            ) : (
              <div className="space-y-3">
                <Field label="Recognition language">
                  <select value={lang} onChange={(e) => setLang(e.target.value)} className={inputClass}>
                    {LANGS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <button
                  onClick={toggleListen}
                  className={
                    "relative flex w-full flex-col items-center gap-2 rounded-2xl border px-4 py-8 transition-colors " +
                    (listening
                      ? "border-rose-400/60 bg-rose-500/10"
                      : "border-border bg-secondary/30 hover:border-primary/40")
                  }
                >
                  <span
                    className={
                      "flex size-14 items-center justify-center rounded-full bg-gradient-to-br text-white " +
                      (listening
                        ? "animate-pulse from-rose-500 to-fuchsia-600"
                        : "from-[var(--brand-blue)] to-[var(--brand-violet)]")
                    }
                  >
                    {listening ? <MicOff className="size-6" /> : <Mic className="size-6" />}
                  </span>
                  <span className="text-xs font-medium">
                    {listening ? "Listening… tap to stop" : "Tap to speak"}
                  </span>
                </button>

                <Field label="Transcript" hint="editable">
                  <textarea
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    rows={3}
                    placeholder="Your speech appears here — you can fix it before sending."
                    className={inputClass}
                  />
                </Field>

                {error && <ErrorNote message={error} />}

                <NeonButton onClick={() => void respond()} loading={busy} className="w-full">
                  Send to NovaNexus
                </NeonButton>
              </div>
            )}
          </Panel>

          {(reply || busy) && (
            <Panel title="Response" hint={speakReplies ? "spoken aloud" : "muted"}>
              {busy && !reply && <p className="text-xs text-primary">Thinking…</p>}
              {reply && (
                <>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{reply}</p>
                  <div className="mt-3 flex gap-2">
                    <NeonButton variant="ghost" onClick={() => speak(reply)}>
                      <Volume2 className="size-3.5" /> Replay
                    </NeonButton>
                    <NeonButton
                      variant="ghost"
                      onClick={() => window.speechSynthesis?.cancel()}
                    >
                      Stop
                    </NeonButton>
                  </div>
                </>
              )}
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Translate" hint="real model translation">
            <div className="space-y-3">
              <Field label="Text">
                <textarea
                  value={translateSource}
                  onChange={(e) => setTranslateSource(e.target.value)}
                  rows={5}
                  placeholder="Paste text, or dictate above and copy it here."
                  className={inputClass}
                />
              </Field>
              <div className="flex gap-2">
                <Field label="Into">
                  <select value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
                    {[
                      "Hindi",
                      "English",
                      "Spanish",
                      "French",
                      "German",
                      "Japanese",
                      "Arabic",
                      "Chinese (Simplified)",
                      "Portuguese",
                      "Russian",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="flex gap-2">
                <NeonButton onClick={() => void translate()} loading={busy}>
                  <Languages className="size-3.5" /> Translate
                </NeonButton>
                <NeonButton
                  variant="ghost"
                  onClick={() => {
                    setTranslateSource(transcript);
                  }}
                >
                  Use transcript
                </NeonButton>
              </div>
              {translated && (
                <div className="rounded-xl border border-border bg-secondary/40 p-3">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{translated}</p>
                  <div className="mt-2 flex gap-2">
                    <NeonButton variant="ghost" onClick={() => speak(translated)}>
                      <Volume2 className="size-3.5" /> Speak
                    </NeonButton>
                    <NeonButton
                      variant="ghost"
                      onClick={() => void navigator.clipboard.writeText(translated).then(() => toast.success("Copied"))}
                    >
                      Copy
                    </NeonButton>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Limits of browser speech">
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <li>• Recognition requires a mic permission prompt and an internet-connected browser engine (Chrome sends audio to Google's service).</li>
              <li>• Languages depend on the browser — Firefox desktop has no recognition at all.</li>
              <li>• Nothing is stored server-side: transcripts live in this tab only.</li>
            </ul>
          </Panel>

          {!supported && (
            <Empty
              icon={MicOff}
              title="Speech not available in this browser"
              body="The Translate panel still works — it uses the language model, not the mic."
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}
