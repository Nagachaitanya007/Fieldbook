import { clsx } from "clsx";
import { Mic } from "lucide-react";
import { useRef, useState } from "react";
import { iconBtn } from "@/components/fieldbook/ui";
import { pickAudioMime, startRecognition } from "@/fieldbook/media";
import { useFieldbook } from "@/fieldbook/store";

type Props = {
  label: string;
  hint?: string;
  compact?: boolean;
  chip?: boolean;
  tile?: boolean;
  menu?: boolean;
  onClip: (blob: Blob, transcript: string, mime: string) => void | Promise<void>;
};

export function VoiceHold({ label, hint, compact = false, chip = false, tile = false, menu = false, onClip }: Props) {
  const setBanner = useFieldbook((state) => state.setBanner);
  const [live, setLive] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recognition = useRef<ReturnType<typeof startRecognition>>(null);
  const transcript = useRef("");
  const stopRequested = useRef(false);
  const starting = useRef(false);

  async function finish() {
    const media = recorder.current;
    recognition.current?.stop();
    recognition.current = null;
    if (!media) {
      setRecording(false);
      return;
    }
    const mime = media.mimeType || "audio/webm";
    const blob = await new Promise<Blob>((resolve) => {
      media.onstop = () => resolve(new Blob(chunks.current, { type: mime }));
      if (media.state !== "inactive") media.stop();
      else resolve(new Blob(chunks.current, { type: mime }));
    });
    media.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
    setRecording(false);
    const said = transcript.current.trim();
    setLive("");
    transcript.current = "";
    if (blob.size > 0) await onClip(blob, said, mime);
  }

  async function start(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || starting.current || recorder.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    stopRequested.current = false;
    starting.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (stopRequested.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mime = pickAudioMime();
      const media = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      media.ondataavailable = (ev) => {
        if (ev.data.size) chunks.current.push(ev.data);
      };
      media.start();
      recorder.current = media;
      transcript.current = "";
      setLive("");
      recognition.current = startRecognition((text) => {
        transcript.current = text;
        setLive(text);
      });
      setRecording(true);
      if (stopRequested.current) await finish();
    } catch {
      setBanner("Microphone is blocked. Allow it to leave a voice note.");
    } finally {
      starting.current = false;
    }
  }

  function stop() {
    stopRequested.current = true;
    if (recorder.current) void finish();
  }

  if (menu) {
    return (
      <button
        type="button"
        className={clsx("menu-row", recording && "bg-accent text-accent-fg")}
        aria-pressed={recording}
        aria-label={recording ? "Listening" : "Hold to talk"}
        onPointerDown={(event) => void start(event)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
      >
        {recording ? <span className="listen-chip fixed inset-x-4 z-30 rounded-full bg-card px-4 py-2 text-center text-sm text-ink shadow-float">{live || "Listening…"}</span> : null}
        <Mic className="size-5" aria-hidden="true" />
        {recording ? "Listening…" : label}
      </button>
    );
  }

  if (tile) {
    return (
      <button
        type="button"
        className={clsx("tool-tile", recording && "bg-accent text-accent-fg")}
        aria-pressed={recording}
        aria-label={recording ? "Listening" : "Hold to talk"}
        onPointerDown={(event) => void start(event)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
      >
        {recording ? <span className="listen-chip fixed inset-x-4 z-30 rounded-full bg-card px-4 py-2 text-center text-sm text-ink shadow-float">{live || "Listening…"}</span> : null}
        <Mic className="size-5" aria-hidden="true" />
        {recording ? "Listening" : label}
      </button>
    );
  }

  if (chip) {
    return (
      <div className="inline-flex max-w-full flex-col">
        <button
          type="button"
          className={clsx("add-chip", recording && "bg-accent text-accent-fg")}
          aria-pressed={recording}
          aria-label={recording ? "Listening" : label}
          onPointerDown={(event) => void start(event)}
          onPointerUp={stop}
          onPointerCancel={stop}
          onContextMenu={(event) => event.preventDefault()}
        >
          <Mic className="size-4" aria-hidden="true" />
          {recording ? "Listening…" : "Hold to talk"}
        </button>
        {recording ? <p className="mt-2 text-sm text-pretty">{live || "Release to keep the clip."}</p> : null}
      </div>
    );
  }

  if (compact) {
    return (
      <span className="relative">
        {recording ? (
          <span className="listen-chip fixed inset-x-4 z-30 rounded-full bg-card px-4 py-2 text-center text-sm text-ink shadow-float">
            {live || "Listening…"}
          </span>
        ) : null}
        <button
          type="button"
          className={clsx(iconBtn, recording && "rec-pulse bg-accent text-accent-fg")}
          aria-pressed={recording}
          aria-label={recording ? "Listening" : label}
          onPointerDown={(event) => void start(event)}
          onPointerUp={stop}
          onPointerCancel={stop}
          onContextMenu={(event) => event.preventDefault()}
        >
          <Mic aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <div>
      <button
        type="button"
        className={clsx(
          "flex min-h-16 w-full items-center justify-center gap-3 rounded-lg border px-4 text-base font-medium",
          recording ? "rec-pulse border-accent bg-accent text-accent-fg" : "border-line bg-card text-ink",
        )}
        aria-pressed={recording}
        onPointerDown={(event) => void start(event)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Mic aria-hidden="true" />
        {recording ? "Listening…" : label}
      </button>
      {hint && !recording ? <p className="mt-2 text-sm text-muted">{hint}</p> : null}
      {recording ? (
        <p className="mt-2 min-h-6 text-sm text-pretty text-ink">{live || "Release to keep the clip. You can fix the transcript after."}</p>
      ) : null}
    </div>
  );
}
