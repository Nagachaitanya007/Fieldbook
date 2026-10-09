import { clsx } from "clsx";
import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/fieldbook/ui";
import { ClipPlayer } from "@/components/fieldbook/media-player";
import { pickAudioMime, startRecognition } from "@/fieldbook/media";
import { startPhoneAudio, stopPhoneAudio } from "@/fieldbook/save-file";
import { useFieldbook } from "@/fieldbook/store";

type Props = {
  onKeep: (blob: Blob, transcript: string, mime: string) => void | Promise<void>;
};

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function VoiceRecorder({ onKeep }: Props) {
  const setBanner = useFieldbook((state) => state.setBanner);
  const [phase, setPhase] = useState<"idle" | "recording" | "preview">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recognition = useRef<ReturnType<typeof startRecognition>>(null);
  const transcript = useRef("");
  const clip = useRef<{ blob: Blob; mime: string } | null>(null);
  const recording = useRef(false);
  const starting = useRef(false);
  const stopRequested = useRef(false);
  const holdStop = useRef(false);
  const holdTimer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const previewUrlRef = useRef("");
  const phoneId = useRef("");

  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 200);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    return () => {
      recognition.current?.stop();
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function rememberPreview(blob: Blob) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(blob);
    previewUrlRef.current = url;
    setPreviewUrl(url);
  }

  function clearPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
  }

  function clearHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }

  async function finish() {
    const phone = phoneId.current;
    recognition.current?.stop();
    recognition.current = null;
    recording.current = false;
    if (phone && window.FieldbookAndroid?.stopAudio) {
      phoneId.current = "";
      const file = await stopPhoneAudio(phone);
      if (!file || !file.size) {
        setPhase("idle");
        setBanner("That recording was empty. Hold a little longer, then let go.");
        return;
      }
      const mime = file.type || "audio/mp4";
      clip.current = { blob: file, mime };
      setLive("");
      rememberPreview(file);
      setPhase("preview");
      return;
    }
    const media = recorder.current;
    if (!media) {
      setPhase("idle");
      return;
    }
    const mime = media.mimeType || "audio/webm";
    const blob = await new Promise<Blob>((resolve) => {
      const mimeType = mime;
      media.onstop = () => {
        window.setTimeout(() => resolve(new Blob(chunks.current, { type: mimeType })), 80);
      };
      if (media.state === "recording") {
        try {
          media.requestData();
        } catch {
          /* the stop event still flushes the clip */
        }
        media.stop();
      } else resolve(new Blob(chunks.current, { type: mime }));
    });
    media.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
    const said = transcript.current.trim();
    setLive(said);
    if (!blob.size) {
      setPhase("idle");
      setBanner("That recording was empty. Try again.");
      return;
    }
    clip.current = { blob, mime };
    rememberPreview(blob);
    setPhase("preview");
  }

  async function begin() {
    if (starting.current || recording.current) return;
    starting.current = true;
    stopRequested.current = false;
    try {
      if (window.FieldbookAndroid?.startAudio) {
        const id = `mic-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        phoneId.current = id;
        const ok = await startPhoneAudio(id);
        if (!ok) {
          phoneId.current = "";
          setBanner("Microphone is blocked. Allow the microphone for Fieldbook, then try again.");
          return;
        }
        if (stopRequested.current) {
          recording.current = true;
          await finish();
          return;
        }
        recording.current = true;
        transcript.current = "";
        setLive("");
        startedAt.current = Date.now();
        setElapsed(0);
        setPhase("recording");
        if (stopRequested.current) await finish();
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (stopRequested.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mime = pickAudioMime();
      const media = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      media.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      media.start(250);
      recorder.current = media;
      recording.current = true;
      transcript.current = "";
      setLive("");
      startedAt.current = Date.now();
      setElapsed(0);
      recognition.current = startRecognition((text) => {
        transcript.current = text;
        setLive(text);
      });
      setPhase("recording");
      if (stopRequested.current) await finish();
    } catch {
      setBanner("Microphone is blocked. Allow it to leave a voice note.");
    } finally {
      starting.current = false;
    }
  }

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || phase === "preview") return;
    if (recording.current) {
      void finish();
      return;
    }
    holdStop.current = false;
    void begin();
    clearHold();
    holdTimer.current = window.setTimeout(() => {
      holdStop.current = true;
    }, 450);
  }

  function onPointerUp() {
    const armed = holdStop.current;
    clearHold();
    holdStop.current = false;
    if (!armed) return;
    stopRequested.current = true;
    if (recording.current) void finish();
  }

  function onPointerCancel() {
    clearHold();
    holdStop.current = false;
  }

  function again() {
    clip.current = null;
    transcript.current = "";
    setLive("");
    setElapsed(0);
    clearPreview();
    setPhase("idle");
  }

  if (phase === "preview" && previewUrl && clip.current) {
    const saved = clip.current;
    return (
      <div>
        <ClipPlayer src={previewUrl} kind="audio" />
        {live ? <p className="mt-3 text-sm text-pretty">{live}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void onKeep(saved.blob, live, saved.mime)}>
            Keep voice note
          </Button>
          <Button onClick={again}>Record again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center py-2 text-center">
      <button
        type="button"
        className={clsx(
          "grid size-20 place-items-center rounded-full shadow-float",
          phase === "recording" ? "rec-pulse bg-accent text-accent-fg" : "bg-accent text-accent-fg",
        )}
        aria-pressed={phase === "recording"}
        aria-label={phase === "recording" ? "Stop recording" : "Start recording"}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(event) => event.preventDefault()}
      >
        {phase === "recording" ? <Square className="size-7 fill-current" aria-hidden="true" /> : <Mic className="size-8" aria-hidden="true" />}
      </button>
      <p className="mt-3 text-3xl font-semibold tabular-nums">{clock(elapsed)}</p>
      <p className="mt-2 max-w-xs text-sm text-pretty text-muted">
        {phase === "recording" ? live || "Recording. Tap to stop, or release if you are holding." : "Tap to start and tap to stop. Or hold, then release."}
      </p>
    </div>
  );
}
