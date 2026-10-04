import { Camera, ImagePlus, Inbox, Mic, PenLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Modal, fieldClass } from "@/components/fieldbook/ui";
import { VoiceRecorder } from "@/components/fieldbook/voice";
import { isHttpUrl } from "@/fieldbook/format";
import { bytesOk, readImageText } from "@/fieldbook/media";
import { capturePhoto, inPhoneApp, pickFiles } from "@/fieldbook/save-file";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField } from "@/fieldbook/types";

type Panel = "menu" | "thought" | "voice" | "photo";
type PendingPhoto = { file: File; url: string };

export function CaptureButton() {
  const createNote = useFieldbook((state) => state.createNote);
  const patchNote = useFieldbook((state) => state.patchNote);
  const add = useFieldbook((state) => state.addAttachment);
  const patchAttachment = useFieldbook((state) => state.patchAttachment);
  const setBanner = useFieldbook((state) => state.setBanner);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("menu");
  const [thought, setThought] = useState("");
  const [name, setName] = useState("");
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function clearPhotos() {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
    setPhotos([]);
  }

  function close() {
    setOpen(false);
    setPanel("menu");
    setThought("");
    setName("");
    setSaving(false);
    clearPhotos();
    busy.current = false;
  }

  function saved(named: boolean) {
    setBanner(named ? "Saved to your notes." : "Saved to Inbox.");
    close();
  }

  function begin(title: string) {
    const named = title.trim();
    return { note: createNote(named, !named), named: Boolean(named) };
  }

  async function saveThought() {
    const value = thought.trim();
    if (!value || busy.current) return;
    busy.current = true;
    setSaving(true);
    const { note, named } = begin(name);
    if (isHttpUrl(value)) {
      const parsed = new URL(value);
      await add({
        noteId: note.id,
        kind: "link",
        name: parsed.hostname,
        mime: "text/uri-list",
        linkUrl: parsed.toString(),
        linkTitle: parsed.hostname,
      });
    } else {
      await patchNote(note.id, (row, now) => {
        row.body = bumpField(row.body, value, now);
      });
    }
    saved(named);
  }

  function stagePhotos(list: File[]) {
    const files = list.filter((file) => {
      if (bytesOk(file.size)) return true;
      setBanner(`${file.name || "That photo"} is over 40 MB.`);
      return false;
    });
    if (!files.length) return;
    clearPhotos();
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current = next.map((item) => item.url);
    setPhotos(next);
    setPanel("photo");
  }

  async function savePhotos() {
    if (!photos.length || busy.current) return;
    busy.current = true;
    setSaving(true);
    const { note, named } = begin(name);
    for (const item of photos) {
      const file = item.file;
      const row = await add({
        noteId: note.id,
        kind: "photo",
        name: file.name && file.name !== "import" ? file.name : "photo.jpg",
        mime: file.type || "image/jpeg",
        blob: file,
      });
      const read = await readImageText(file);
      if (read.text) await patchAttachment(row.id, { ocrText: read.text });
    }
    saved(named);
  }

  async function choosePhotos() {
    if (inPhoneApp()) {
      const files = await pickFiles("image/*", true);
      stagePhotos(files);
      return;
    }
    photoRef.current?.click();
  }

  async function takePhoto() {
    if (inPhoneApp()) {
      const file = await capturePhoto();
      if (file) stagePhotos([file]);
      return;
    }
    cameraRef.current?.click();
  }

  const title = panel === "voice" ? "Voice note" : panel === "thought" ? "Thought" : panel === "photo" ? "Photo" : "Capture";

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-14 items-center gap-2 rounded-full bg-card px-5 text-base font-medium text-ink shadow-float"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Inbox className="size-5" aria-hidden="true" />
        Capture
      </button>
      <input
        ref={photoRef}
        className="sr-only"
        tabIndex={-1}
        type="file"
        accept="image/*"
        multiple
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          stagePhotos(files);
        }}
      />
      <input
        ref={cameraRef}
        className="sr-only"
        tabIndex={-1}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          stagePhotos(files);
        }}
      />
      {open ? (
        <Modal title={title} onClose={close}>
          {panel === "voice" ? (
            <div>
              <NameField name={name} onChange={setName} />
              <div className="mt-4">
                <VoiceRecorder
                  onKeep={async (blob, transcript, mime) => {
                    if (busy.current) return;
                    busy.current = true;
                    const { note, named } = begin(name);
                    await add({
                      noteId: note.id,
                      kind: "voice",
                      name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
                      mime,
                      blob,
                      transcript,
                    });
                    saved(named);
                  }}
                />
              </div>
            </div>
          ) : panel === "thought" ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void saveThought();
              }}
            >
              <NameField name={name} onChange={setName} />
              <textarea
                className={`${fieldClass} mt-3 min-h-32 py-3`}
                placeholder="A thought, a scrap, a link"
                aria-label="Thought"
                value={thought}
                autoFocus
                onChange={(event) => setThought(event.target.value)}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" type="submit" disabled={saving || !thought.trim()}>
                  Save
                </Button>
                <Button type="button" onClick={() => setPanel("menu")}>
                  Back
                </Button>
              </div>
            </form>
          ) : panel === "photo" ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void savePhotos();
              }}
            >
              <div className="flex gap-2 overflow-x-auto pb-1">
                {photos.map((item) => (
                  <img
                    key={item.url}
                    src={item.url}
                    alt=""
                    className="h-28 w-28 shrink-0 rounded-lg border border-line object-cover"
                  />
                ))}
              </div>
              <div className="mt-3">
                <NameField name={name} onChange={setName} autoFocus />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" type="submit" disabled={saving}>
                  Save
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    clearPhotos();
                    setPanel("menu");
                  }}
                >
                  Choose again
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-1">
              <button type="button" className="menu-row" onClick={() => setPanel("thought")}>
                <PenLine className="size-5" aria-hidden="true" /> Thought
              </button>
              <button type="button" className="menu-row" disabled={saving} onClick={() => void choosePhotos()}>
                <ImagePlus className="size-5" aria-hidden="true" /> Photo
              </button>
              <button type="button" className="menu-row" disabled={saving} onClick={() => void takePhoto()}>
                <Camera className="size-5" aria-hidden="true" /> Camera
              </button>
              <button type="button" className="menu-row" onClick={() => setPanel("voice")}>
                <Mic className="size-5" aria-hidden="true" /> Voice note
              </button>
              <p className="px-3 pt-3 text-sm text-muted">Name it to put it with your notes. Leave the name blank and it stays in Inbox.</p>
            </div>
          )}
        </Modal>
      ) : null}
    </>
  );
}

function NameField({ name, onChange, autoFocus = false }: { name: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <input
      className={fieldClass}
      placeholder="Name it"
      aria-label="Name"
      value={name}
      maxLength={80}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
