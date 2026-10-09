import { useEffect, useRef, useState, lazy, Suspense, type ReactNode } from "react";
import {
  Camera,
  Circle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  ImagePlus,
  Link2,
  Mic,
  Plus,
  RotateCw,
  Trash2,
  Video,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { db } from "@/fieldbook/db";
import { formatBytes } from "@/fieldbook/format";
import { inPhoneApp, capturePhoto, captureVideo, openBlob, pickFiles, saveBlob } from "@/fieldbook/save-file";
import { assertVideoLength, bytesOk, pickVideoMime, readImageText } from "@/fieldbook/media";
import { useFieldbook } from "@/fieldbook/store";
import type { Attachment } from "@/fieldbook/types";
import { VIDEO_MAX_SEC } from "@/fieldbook/types";
import { Button, Modal, fieldClass, iconBtn } from "./ui";
import { VoiceRecorder } from "./voice";
import { ClipPlayer } from "./media-player";

const PdfView = lazy(() => import("./pdf-view").then((mod) => ({ default: mod.PdfView })));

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
    <>
      <button type="button" className="size-20 shrink-0 overflow-hidden rounded-lg bg-paper" onClick={() => setOpen(true)} aria-label={`Open ${row.name}`}>
        {url ? (
          <img src={url} alt={row.caption || row.name} className="size-full object-cover" style={{ transform: `rotate(${row.rotation}deg)` }} />
        ) : (
          <span className="grid size-full place-items-center text-sm text-muted">Photo</span>
        )}
      </button>
      {open ? (
        <Modal title={row.caption || "Photo"} wide onClose={() => setOpen(false)}>
          {url ? <img src={url} alt={row.caption || row.name} className="max-h-[75dvh] w-full rounded-md object-contain" style={{ transform: `rotate(${row.rotation}deg)` }} /> : null}
          <label className="mt-3 block text-sm text-muted" htmlFor={`cap-${row.id}`}>
            Caption
          </label>
          <input
            id={`cap-${row.id}`}
            className={`${fieldClass} mt-1`}
            value={row.caption}
            placeholder="Caption"
            onChange={(event) => void patch(row.id, { caption: event.target.value })}
          />
          <label className="mt-3 block text-sm text-muted" htmlFor={`ocr-${row.id}`}>
            Text in this photo
          </label>
          <textarea
            id={`ocr-${row.id}`}
            className={`${fieldClass} mt-1 min-h-20 py-2`}
            value={row.ocrText}
            placeholder="Used for search"
            onChange={(event) => void patch(row.id, { ocrText: event.target.value })}
          />
          <div className="mt-3 flex flex-wrap gap-1">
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
        </Modal>
      ) : null}
    </>
  );
}

function VoiceCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const patch = useFieldbook((state) => state.patchAttachment);
  const remove = useFieldbook((state) => state.removeAttachment);
  return (
    <article className="rounded-lg border border-line bg-card p-3">
      <p className="text-sm font-medium">Voice</p>
      {url ? (
        <div className="mt-2">
          <ClipPlayer src={url} kind="audio" />
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">Loading the voice note…</p>
      )}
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
    <article className="overflow-hidden rounded-lg border border-line bg-card">
      <p className="px-3 pt-3 text-sm font-medium">Video</p>
      {url ? (
        <div className="mt-2">
          <ClipPlayer src={url} kind="video" />
        </div>
      ) : (
        <p className="px-3 py-6 text-sm text-muted">Loading the video…</p>
      )}
      <div className="flex items-center justify-between px-3 pb-2">
        <p className="text-sm text-muted">Short clip, under 60 seconds.</p>
        <button type="button" className={`${iconBtn} text-danger`} aria-label="Remove video" onClick={() => void remove(row.id)}>
          <Trash2 />
        </button>
      </div>
    </article>
  );
}

function isPdf(row: Attachment) {
  return row.mime === "application/pdf" || row.name.toLowerCase().endsWith(".pdf");
}

function bytesLookLikePdf(bytes: Uint8Array) {
  return bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function isImageFile(row: Attachment) {
  return row.mime.startsWith("image/");
}

function isTextFile(row: Attachment) {
  if (row.mime.startsWith("text/")) return true;
  if (row.mime === "application/json" || row.mime === "application/xml") return true;
  return /\.(txt|md|csv|json|log)$/i.test(row.name);
}

function FileCard({ row }: { row: Attachment }) {
  const url = useBlobUrl(row.blobId);
  const remove = useFieldbook((state) => state.removeAttachment);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sniffedPdf, setSniffedPdf] = useState(false);

  useEffect(() => {
    if (!open) {
      setSniffedPdf(false);
      return;
    }
    if (!row.blobId || isPdf(row) || isImageFile(row) || isTextFile(row)) return;
    let dead = false;
    void db.getBlob(row.blobId).then(async (blob) => {
      if (!blob || dead) return;
      const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
      if (!dead && bytesLookLikePdf(head)) setSniffedPdf(true);
    });
    return () => {
      dead = true;
    };
  }, [open, row]);

  useEffect(() => {
    if (!open || !row.blobId || !isTextFile(row)) return;
    let dead = false;
    void db.getBlob(row.blobId).then(async (blob) => {
      if (!blob || dead) return;
      const value = await blob.slice(0, 200_000).text();
      if (!dead) setText(value);
    });
    return () => {
      dead = true;
    };
  }, [open, row]);

  return (
    <article className="flex items-center gap-2 rounded-lg border border-line bg-card p-3">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setOpen(true)}>
        <FileText aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{row.name}</span>
          <span className="block text-sm text-muted tabular-nums">{formatBytes(row.size)} · Preview</span>
        </span>
      </button>
      {url ? (
        <button
          type="button"
          className="grid size-12 place-items-center rounded-md"
          aria-label="Download"
          onClick={() => {
            void fetch(url)
              .then((res) => res.blob())
              .then((blob) => saveBlob(blob, row.name))
              .then((onPhone) => {
                if (onPhone) useFieldbook.getState().setBanner(`Saved ${row.name} in Downloads.`);
              });
          }}
        >
          <Download aria-hidden="true" />
        </button>
      ) : null}
      <button type="button" className={iconBtn} aria-label="Remove file" onClick={() => void remove(row.id)}>
        <Trash2 />
      </button>
      {open ? (
        <Modal title={row.name} wide onClose={() => setOpen(false)}>
          {isImageFile(row) && url ? (
            <img src={url} alt={row.name} className="max-h-[70dvh] w-full object-contain" />
          ) : (isPdf(row) || sniffedPdf) && row.blobId ? (
            <Suspense fallback={<p className="text-sm text-muted">Opening the PDF…</p>}>
              <PdfView blobId={row.blobId} />
            </Suspense>
          ) : isTextFile(row) ? (
            <pre className="max-h-[70dvh] overflow-auto whitespace-pre-wrap text-sm">{text || "Reading…"}</pre>
          ) : (
            <div>
              <p className="text-pretty text-muted">This file can’t be drawn in the note. Download it, or open it in another app.</p>
              {url ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {inPhoneApp() ? (
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-medium text-accent-fg"
                      onClick={() => {
                        void fetch(url)
                          .then((res) => res.blob())
                          .then((blob) => openBlob(blob, row.name));
                      }}
                    >
                      Open
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center rounded-md bg-sunken px-4 font-medium"
                    onClick={() => {
                      void fetch(url)
                        .then((res) => res.blob())
                        .then((blob) => saveBlob(blob, row.name))
                        .then((onPhone) => {
                          if (onPhone) useFieldbook.getState().setBanner(`Saved ${row.name} in Downloads.`);
                        });
                    }}
                  >
                    Download
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </Modal>
      ) : null}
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

export function AttachmentList({
  noteId,
  markId,
  after,
  format,
  more,
}: {
  noteId: string;
  markId?: string | null;
  after?: ReactNode;
  format?: ReactNode;
  more?: ReactNode;
}) {
  const rows = useFieldbook(
    useShallow((state) =>
      state.attachments
        .filter((row) => row.noteId === noteId)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt),
    ),
  );
  const add = useFieldbook((state) => state.addAttachment);
  const patch = useFieldbook((state) => state.patchAttachment);
  const setBanner = useFieldbook((state) => state.setBanner);
  const photoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [recording, setRecording] = useState(false);
  const [pendingVideo, setPendingVideo] = useState<{ url: string; blob: Blob; mime: string } | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stopTimer = useRef<number | null>(null);

  async function addFiles(list: FileList | readonly File[] | null, forced?: "photo" | "video" | "file") {
    setAddOpen(false);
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
    const url = URL.createObjectURL(blob);
    setPendingVideo((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return { url, blob, mime };
    });
  }

  function discardVideo() {
    if (stopTimer.current) window.clearTimeout(stopTimer.current);
    const media = recorder.current;
    if (media) {
      if (media.state !== "inactive") media.stop();
      media.stream.getTracks().forEach((track) => track.stop());
      recorder.current = null;
    }
    setRecording(false);
    if (previewRef.current) previewRef.current.srcObject = null;
    setPendingVideo((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  function closeAdd() {
    discardVideo();
    setVoiceOpen(false);
    setAddOpen(false);
  }

  async function startVideo() {
    setPendingVideo((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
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

  function choosePhotos() {
    if (inPhoneApp()) {
      setAddOpen(false);
      void pickFiles("image/*", true).then((files) => addFiles(files, "photo"));
      return;
    }
    photoRef.current?.click();
  }

  function takePhoto() {
    if (inPhoneApp()) {
      setAddOpen(false);
      void capturePhoto().then((file) => {
        if (file) void addFiles([file], "photo");
      });
      return;
    }
    cameraRef.current?.click();
  }

  function chooseVideos() {
    if (inPhoneApp()) {
      setAddOpen(false);
      void pickFiles("video/*", false).then((files) => addFiles(files, "video"));
      return;
    }
    videoRef.current?.click();
  }

  function recordVideo() {
    if (inPhoneApp()) {
      setAddOpen(false);
      void captureVideo().then((file) => {
        if (file) void addFiles([file], "video");
      });
      return;
    }
    void (recording ? stopVideo() : startVideo());
  }

  function chooseFiles() {
    if (inPhoneApp()) {
      setAddOpen(false);
      void pickFiles("*/*", true).then((files) => addFiles(files));
      return;
    }
    fileRef.current?.click();
  }

  const photos = rows.filter((row) => row.kind === "photo");
  const rest = rows.filter((row) => row.kind !== "photo");

  return (
    <div className="contents">
      {photos.length ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((row) => (
            <div key={row.id} id={`att-${row.id}`} className={markId === row.id ? "rounded-lg ring-2 ring-accent" : undefined}>
              <PhotoCard row={row} />
            </div>
          ))}
        </div>
      ) : null}
      {rest.length ? (
        <div className="mt-3 space-y-3">
          {rest.map((row) => {
            const marked = markId === row.id ? "rounded-xl ring-2 ring-accent" : undefined;
            const body = row.kind === "voice" ? <VoiceCard row={row} /> : row.kind === "video" ? <VideoCard row={row} /> : row.kind === "link" ? <LinkCard row={row} /> : <FileCard row={row} />;
            return (
              <div key={row.id} id={`att-${row.id}`} className={marked}>
                {body}
              </div>
            );
          })}
        </div>
      ) : null}
      {after}
      <div className="note-bar">
        <div className="flex items-center gap-3">
          <button type="button" className="note-round" aria-label="Add to this note" aria-expanded={addOpen} onClick={() => setAddOpen(true)}>
            <Plus className="size-5" aria-hidden="true" />
          </button>
          {format}
        </div>
        {more}
      </div>
      <input ref={photoRef} className="sr-only" tabIndex={-1} type="file" accept="image/*" multiple onChange={(event) => void addFiles(event.target.files, "photo")} />
      <input ref={cameraRef} className="sr-only" tabIndex={-1} type="file" accept="image/*" capture="environment" onChange={(event) => void addFiles(event.target.files, "photo")} />
      <input ref={videoRef} className="sr-only" tabIndex={-1} type="file" accept="video/*" onChange={(event) => void addFiles(event.target.files, "video")} />
      <input ref={fileRef} className="sr-only" tabIndex={-1} type="file" multiple onChange={(event) => void addFiles(event.target.files)} />
      {addOpen ? (
        <Modal title={voiceOpen ? "Voice note" : pendingVideo ? "Video" : "Add to this note"} onClose={closeAdd}>
          {voiceOpen ? (
            <VoiceRecorder
              onKeep={async (blob, transcript, mime) => {
                await add({
                  noteId,
                  kind: "voice",
                  name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
                  mime,
                  blob,
                  transcript,
                });
                setVoiceOpen(false);
                setAddOpen(false);
              }}
            />
          ) : pendingVideo ? (
            <div>
              <ClipPlayer src={pendingVideo.url} kind="video" />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    const clip = pendingVideo;
                    setPendingVideo(null);
                    setAddOpen(false);
                    void add({
                      noteId,
                      kind: "video",
                      name: clip.mime.includes("mp4") ? "clip.mp4" : "clip.webm",
                      mime: clip.mime,
                      blob: clip.blob,
                      durationMs: null,
                    });
                    window.setTimeout(() => URL.revokeObjectURL(clip.url), 500);
                  }}
                >
                  Keep video
                </Button>
                <Button onClick={discardVideo}>Record again</Button>
              </div>
            </div>
          ) : (
            <>
              <div className={recording ? "mb-3 overflow-hidden rounded-lg border border-line bg-sunken" : "hidden"}>
                <video ref={previewRef} autoPlay muted playsInline className="aspect-video w-full object-cover" />
                <p className="flex items-center gap-2 px-3 py-2 text-sm font-medium">
                  <span className="size-2 rounded-full bg-danger" aria-hidden="true" />
                  Recording. Stops at 60 seconds.
                </p>
              </div>
              <div className="space-y-1">
                <button type="button" className="menu-row" onClick={() => setVoiceOpen(true)} disabled={recording}>
                  <Mic className="size-5" aria-hidden="true" /> Voice note
                </button>
                <button type="button" className="menu-row" onClick={takePhoto}>
                  <Camera className="size-5" aria-hidden="true" /> Camera
                </button>
                <button type="button" className="menu-row" onClick={choosePhotos}>
                  <ImagePlus className="size-5" aria-hidden="true" /> Photo
                </button>
                <button type="button" className="menu-row" onClick={chooseVideos}>
                  <Video className="size-5" aria-hidden="true" /> Video
                </button>
                <button type="button" className="menu-row" onClick={recordVideo}>
                  <Circle className={recording ? "size-5 fill-danger text-danger" : "size-5"} aria-hidden="true" /> {recording ? "Stop recording" : "Record a video"}
                </button>
                <button type="button" className="menu-row" onClick={chooseFiles}>
                  <FileText className="size-5" aria-hidden="true" /> File
                </button>
                <button
                  type="button"
                  className="menu-row"
                  onClick={() => {
                    closeAdd();
                    setLinkOpen(true);
                  }}
                >
                  <Link2 className="size-5" aria-hidden="true" /> Link
                </button>
              </div>
            </>
          )}
        </Modal>
      ) : null}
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
    </div>
  );
}
