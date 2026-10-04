import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function ClipPlayer({ src, kind }: { src: string; kind: "audio" | "video" }) {
  const media = useRef<HTMLMediaElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setTime(0);
    setDuration(0);
  }, [src]);

  function bind(node: HTMLMediaElement | null) {
    media.current = node;
  }

  function toggle() {
    const element = media.current;
    if (!element) return;
    if (element.paused) void element.play();
    else element.pause();
  }

  function onTime() {
    const element = media.current;
    if (!element) return;
    setTime(element.currentTime || 0);
    if (Number.isFinite(element.duration)) setDuration(element.duration);
  }

  const seekable = Number.isFinite(duration) && duration > 0;

  const controls = (
    <div className="flex items-center gap-3 px-3 py-3">
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-fg"
        aria-label={playing ? "Pause" : "Play"}
        onClick={toggle}
      >
        {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5 fill-current" aria-hidden="true" />}
      </button>
      <div className="min-w-0 flex-1">
        <input
          className="clip-range"
          type="range"
          min={0}
          max={1000}
          step={1}
          value={seekable ? Math.round((time / duration) * 1000) : 0}
          aria-label="Position"
          disabled={!seekable}
          onChange={(event) => {
            const element = media.current;
            if (!element || !seekable) return;
            const next = (Number(event.target.value) / 1000) * duration;
            element.currentTime = next;
            setTime(next);
          }}
        />
        <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
          <span>{clock(time)}</span>
          <span>{seekable ? clock(duration) : "—"}</span>
        </div>
      </div>
    </div>
  );

  if (kind === "video") {
    return (
      <div className="overflow-hidden">
        <div className="relative bg-sunken">
          <video
            ref={bind}
            src={src}
            playsInline
            preload="metadata"
            className="max-h-80 w-full bg-sunken object-contain"
            onTimeUpdate={onTime}
            onLoadedMetadata={onTime}
            onDurationChange={onTime}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onClick={toggle}
          />
          {playing ? null : (
            <button type="button" className="absolute inset-0 grid place-items-center" aria-label="Play video" onClick={toggle}>
              <span className="grid size-14 place-items-center rounded-full bg-accent text-accent-fg shadow-float">
                <Play className="size-7 fill-current" aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
        {controls}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-line bg-sunken">
      <audio
        ref={bind}
        src={src}
        preload="metadata"
        onTimeUpdate={onTime}
        onLoadedMetadata={onTime}
        onDurationChange={onTime}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {controls}
    </div>
  );
}
