import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  Link2,
  RotateCw,
  Trash2,
  Video,
} from "lucide-react";
import { db } from "@/fieldbook/db";
import { formatBytes } from "@/fieldbook/format";
import { assertVideoLength, bytesOk, pickVideoMime, readImageText } from "@/fieldbook/media";
import { useFieldbook } from "@/fieldbook/store";
import type { Attachment } from "@/fieldbook/types";
import { VIDEO_MAX_SEC } from "@/fieldbook/types";
import { Button, Modal, fieldClass, iconBtn } from "./ui";
import { VoiceHold } from "./voice";

function useBlobUrl(blobId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blobId) return;
    let dead = false;
    let current = "";
    void db.getBlob(blobId).then((blob) => {
      if (!blob || dead) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    });
    return () => {
      dead = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [blobId]);
  return url;
}

function PhotoCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const patch = useFieldbook((state) => state.patchAttachment);
  const remove = useFieldbook((state) => state.removeAttachment);
  const reorder = useFieldbook((state) => state.reorderAttachment);
  const [open, setOpen] = useState(false);

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-card">
      <button type="button" className="block w-full bg-paper" onClick={() => setOpen(true)} aria-label={`Open ${row.name}`}>
        {url ? (
          <img
            src={url}
            alt={row.caption || row.name}
            className="aspect-square w-full object-cover"
            style={{ transform: `rotate(${row.rotation}deg)` }}
          />
        ) : (
          <div className="grid aspect-square place-items-center text-sm text-muted">Photo</div>
        )}
      </button>
      <div className="space-y-2 p-3">
        <input
          className={fieldClass}
          value={row.caption}
          placeholder="Caption"
          aria-label="Caption"
          onChange={(event) => void patch(row.id, { caption: event.target.value })}
        />
        <textarea
          className={`${fieldClass} min-h-20 py-2`}
          value={row.ocrText}
          placeholder="Text in this photo, for search"
          aria-label="Text in this photo"
          onChange={(event) => void patch(row.id, { ocrText: event.target.value })}
        />
        <p className="text-sm text-muted">Typed or read on this device. Used for search.</p>
        <div className="flex flex-wrap gap-1">
          <button type="button" className={iconBtn} aria-label="Rotate" onClick={() => void patch(row.id, { rotation: (row.rotation + 90) % 360 })}>
            <RotateCw />
          </button>
          <button type="button" className={iconBtn} aria-label="Move earlier" onClick={() => void reorder(row.id, -1)}>
            <ChevronLeft />
          </button>
          <button type="button" className={iconBtn} aria-label="Move later" onClick={() => void reorder(row.id, 1)}>
            <ChevronRight />
          </button>
          <button type="button" className={iconBtn} aria-label="Remove photo" onClick={() => void remove(row.id)}>
            <Trash2 />
          </button>
        </div>
      </div>
      {open && url ? (
        <Modal title={row.caption || "Photo"} onClose={() => setOpen(false)}>
          <img src={url} alt={row.caption || row.name} className="max-h-[60dvh] w-full rounded-md object-contain" style={{ transform: `rotate(${row.rotation}deg)` }} />
          {row.ocrText ? <p className="mt-3 whitespace-pre-wrap text-pretty">{row.ocrText}</p> : null}
        </Modal>
      ) : null}
    </article>
  );
}

function VoiceCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const patch = useFieldbook((state) => state.patchAttachment);
  const remove = useFieldbook((state) => state.removeAttachment);
  return (
    <article className="rounded-lg border border-line bg-card p-3">
      <p className="text-sm font-medium">Voice</p>
      {url ? <audio controls src={url} className="mt-2 w-full" /> : null}
      <label className="mt-3 block text-sm text-muted" htmlFor={`tr-${row.id}`}>
        Transcript
      </label>
      <textarea
        id={`tr-${row.id}`}
        className={`${fieldClass} mt-1 min-h-24 py-2`}
        value={row.transcript}
        placeholder="Fix the words so search can find them"
        onChange={(event) => void patch(row.id, { transcript: event.target.value })}
      />
      <button type="button" className={`${iconBtn} mt-1 text-danger`} aria-label="Remove voice clip" onClick={() => void remove(row.id)}>
        <Trash2 />
      </button>
    </article>
  );
}

function VideoCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const remove = useFieldbook((state) => state.removeAttachment);
  return (
    <article className="rounded-lg border border-line bg-card p-3">
      <p className="text-sm font-medium">Video</p>
      {url ? <video controls playsInline src={url} className="mt-2 max-h-80 w-full rounded-md bg-ink" /> : null}
      <p className="mt-2 text-sm text-muted">Playback only. Clips stay under 60 seconds.</p>
      <button type="button" className={`${iconBtn} text-danger`} aria-label="Remove video" onClick={() => void remove(row.id)}>
        <Trash2 />
      </button>
    </article>
  );
}

function FileCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const remove = useFieldbook((state) => state.removeAttachment);
  return (
    <article className="flex items-center gap-2 rounded-lg border border-line bg-card p-3">
      <FileText aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{row.name}</p>
        <p className="text-sm text-muted tabular-nums">{formatBytes(row.size)}</p>
      </div>
      {url ? (
        <a className="grid size-12 place-items-center rounded-md" href={url} download={row.name}>
          <span className="sr-only">Download</span>
          <FileText aria-hidden="true" />
        </a>
      ) : null}
      <button type="button" className={iconBtn} aria-label="Remove file" onClick={() => void remove(row.id)}>
        <Trash2 />
      </button>
    </article>
  );
}

function LinkCard({ row }: { row: Attachment }) {
  const patch = useFieldbook((state) => state.patchAttachment);
  const remove = useFieldbook((state) => state.removeAttachment);
  return (
    <article className="rounded-lg border border-line bg-card p-3">
      <a className="break-all font-medium underline decoration-line underline-offset-4" href={row.linkUrl} target="_blank" rel="noreferrer">
        {row.linkTitle || row.linkUrl}
      </a>
      <input
        className={`${fieldClass} mt-2`}
        value={row.linkTitle}
        aria-label="Link title"
        placeholder="Link title"
        onChange={(event) => void patch(row.id, { linkTitle: event.target.value })}
      />
      <button type="button" className={`${iconBtn} text-danger`} aria-label="Remove link" onClick={() => void remove(row.id)}>
        <Trash2 />
      </button>
    </article>
  );
}

export function AttachmentList({ noteId, rows }: { noteId: string; rows: Attachment[] }) {
  const add = useFieldbook((state) => state.addAttachment);
  const patch = useFieldbook((state) => state.patchAttachment);
  const setBanner = useFieldbook((state) => state.setBanner);
  const photoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [recording, setRecording] = useState(false);
  const previewRef = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stopTimer = useRef<number | null>(null);

  async function addFiles(list: FileList | null, forced?: "photo" | "video" | "file") {
    if (!list?.length) return;
    for (const file of Array.from(list)) {
      if (!bytesOk(file.size)) {
        setBanner(`${file.name} is over 40 MB.`);
        continue;
      }
      const kind = forced ?? (file.type.startsWith("image/") ? "photo" : file.type.startsWith("video/") ? "video" : "file");
      if (kind === "video") {
        try {
          await assertVideoLength(file);
        } catch (error) {
          setBanner(error instanceof Error ? error.message : "That video was skipped.");
          continue;
        }
      }
      const row = await add({
        noteId,
        kind,
        name: file.name || kind,
        mime: file.type || "application/octet-stream",
        blob: file,
        durationMs: kind === "video" ? null : null,
      });
      if (kind === "photo") {
        const read = await readImageText(file);
        if (read.text) await patch(row.id, { ocrText: read.text });
        else if (!read.available) setBanner("This browser has no on-device text reader. Type the label so search can find it.");
      }
    }
  }

  async function stopVideo() {
    if (stopTimer.current) window.clearTimeout(stopTimer.current);
    const media = recorder.current;
    if (!media) return;
    const mime = media.mimeType || "video/webm";
    const blob = await new Promise<Blob>((resolve) => {
      media.onstop = () => resolve(new Blob(chunks.current, { type: mime }));
      if (media.state !== "inactive") media.stop();
      else resolve(new Blob(chunks.current, { type: mime }));
    });
    media.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
    setRecording(false);
    if (previewRef.current) previewRef.current.srcObject = null;
    if (!blob.size) return;
    await add({
      noteId,
      kind: "video",
      name: mime.includes("mp4") ? "clip.mp4" : "clip.webm",
      mime,
      blob,
      durationMs: Math.min(VIDEO_MAX_SEC, 60) * 1000,
    });
  }

  async function startVideo() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (previewRef.current) previewRef.current.srcObject = stream;
      const mime = pickVideoMime();
      const media = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      media.ondataavailable = (ev) => {
        if (ev.data.size) chunks.current.push(ev.data);
      };
      media.start();
      recorder.current = media;
      setRecording(true);
      stopTimer.current = window.setTimeout(() => void stopVideo(), VIDEO_MAX_SEC * 1000);
    } catch {
      setBanner("Camera is blocked. You can still pick a video file under 60 seconds.");
    }
  }

  function saveLink() {
    const url = linkUrl.trim();
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("bad");
      void add({
        noteId,
        kind: "link",
        name: linkTitle.trim() || parsed.hostname,
        mime: "text/uri-list",
        linkUrl: parsed.toString(),
        linkTitle: linkTitle.trim() || parsed.hostname,
      });
      setLinkOpen(false);
      setLinkUrl("");
      setLinkTitle("");
    } catch {
      setBanner("Enter a full http or https link.");
    }
  }

  const photos = rows.filter((row) => row.kind === "photo");
  const rest = rows.filter((row) => row.kind !== "photo");

  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl">Attachments</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => photoRef.current?.click()}>
          <ImagePlus aria-hidden="true" /> Photos
        </Button>
        <Button onClick={() => cameraRef.current?.click()}>
          <Camera aria-hidden="true" /> Camera
        </Button>
        <Button onClick={() => videoRef.current?.click()}>
          <Video aria-hidden="true" /> Video file
        </Button>
        <Button onClick={() => void startVideo()}>
          <Video aria-hidden="true" /> Record 60s
        </Button>
        <Button onClick={() => fileRef.current?.click()}>
          <FileText aria-hidden="true" /> File
        </Button>
        <Button onClick={() => setLinkOpen(true)}>
          <Link2 aria-hidden="true" /> Link
        </Button>
      </div>
      <input ref={photoRef} className="sr-only" tabIndex={-1} type="file" accept="image/*" multiple onChange={(event) => void addFiles(event.target.files, "photo")} />
      <input ref={cameraRef} className="sr-only" tabIndex={-1} type="file" accept="image/*" capture="environment" onChange={(event) => void addFiles(event.target.files, "photo")} />
      <input ref={videoRef} className="sr-only" tabIndex={-1} type="file" accept="video/*" onChange={(event) => void addFiles(event.target.files, "video")} />
      <input ref={fileRef} className="sr-only" tabIndex={-1} type="file" multiple onChange={(event) => void addFiles(event.target.files)} />
      <div className="mt-4">
        <VoiceHold
          label="Hold to add a voice clip"
          onClip={async (blob, transcript, mime) => {
            await add({
              noteId,
              kind: "voice",
              name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
              mime,
              blob,
              transcript,
            });
          }}
        />
      </div>
      {recording ? (
        <div className="mt-3 rounded-lg border border-line bg-card p-3">
          <p className="text-sm font-medium">Recording. Stops at 60 seconds.</p>
          <Button className="mt-3" variant="primary" onClick={() => void stopVideo()}>
            Stop
          </Button>
        </div>
      ) : null}
      <video
        ref={previewRef}
        autoPlay
        muted
        playsInline
        className={recording ? "mt-3 max-h-64 w-full rounded-md bg-ink" : "hidden"}
      />
      {photos.length ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">{photos.map((row) => <PhotoCard key={row.id} row={row} />)}</div>
      ) : null}
      <div className="mt-3 space-y-3">
        {rest.map((row) => {
          if (row.kind === "voice") return <VoiceCard key={row.id} row={row} />;
          if (row.kind === "video") return <VideoCard key={row.id} row={row} />;
          if (row.kind === "link") return <LinkCard key={row.id} row={row} />;
          return <FileCard key={row.id} row={row} />;
        })}
      </div>
      {linkOpen ? (
        <Modal title="Add a link" onClose={() => setLinkOpen(false)}>
          <label className="block text-sm text-muted" htmlFor="link-url">
            URL
          </label>
          <input id="link-url" className={`${fieldClass} mt-1`} value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://" inputMode="url" />
          <label className="mt-3 block text-sm text-muted" htmlFor="link-title">
            Title
          </label>
          <input id="link-title" className={`${fieldClass} mt-1`} value={linkTitle} onChange={(event) => setLinkTitle(event.target.value)} placeholder="What it is" />
          <Button className="mt-4" variant="primary" onClick={saveLink}>
            Save link
          </Button>
        </Modal>
      ) : null}
    </section>
  );
}
