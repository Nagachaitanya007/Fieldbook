import { Camera, ImagePlus, Inbox, Mic, PenLine } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Modal, fieldClass } from "@/components/fieldbook/ui";
import { VoiceRecorder } from "@/components/fieldbook/voice";
import { isHttpUrl } from "@/fieldbook/format";
import { bytesOk, readImageText } from "@/fieldbook/media";
import { capturePhoto, inPhoneApp, pickFiles } from "@/fieldbook/save-file";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField } from "@/fieldbook/types";

type Panel = "menu" | "thought" | "voice";

export function CaptureButton() {
  const createNote = useFieldbook((state) => state.createNote);
  const patchNote = useFieldbook((state) => state.patchNote);
  const add = useFieldbook((state) => state.addAttachment);
  const patchAttachment = useFieldbook((state) => state.patchAttachment);
  const setBanner = useFieldbook((state) => state.setBanner);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("menu");
  const [thought, setThought] = useState("");
  const [saving, setSaving] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  function close() {
    setOpen(false);
    setPanel("menu");
    setThought("");
    setSaving(false);
  }

  function saved() {
    setBanner("Saved to Inbox.");
    close();
  }

  async function saveThought() {
    const value = thought.trim();
    if (!value || busy.current) return;
    busy.current = true;
    setSaving(true);
    const note = createNote("", true);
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
    saved();
  }

  async function savePhotos(list: File[]) {
    const files = list.filter((file) => {
      if (bytesOk(file.size)) return true;
      setBanner(`${file.name} is over 40 MB.`);
      return false;
    });
    if (!files.length || busy.current) return;
    busy.current = true;
    setSaving(true);
    const note = createNote("", true);
    for (const file of files) {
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
    saved();
  }

  async function choosePhotos() {
    if (inPhoneApp()) {
      const files = await pickFiles("image/*", true);
      await savePhotos(files);
      return;
    }
    photoRef.current?.click();
  }

  async function takePhoto() {
    if (inPhoneApp()) {
      const file = await capturePhoto();
      if (file) await savePhotos([file]);
      return;
    }
    cameraRef.current?.click();
  }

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
          void savePhotos(files);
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
          void savePhotos(files);
        }}
      />
      {open ? (
        <Modal title={panel === "voice" ? "Voice note" : panel === "thought" ? "Thought" : "Capture"} onClose={close}>
          {panel === "voice" ? (
            <VoiceRecorder
              onKeep={async (blob, transcript, mime) => {
                if (busy.current) return;
                busy.current = true;
                const note = createNote("", true);
                await add({
                  noteId: note.id,
                  kind: "voice",
                  name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
                  mime,
                  blob,
                  transcript,
                });
                saved();
              }}
            />
          ) : panel === "thought" ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void saveThought();
              }}
            >
              <textarea
                className={`${fieldClass} min-h-32 py-3`}
                placeholder="A thought, a scrap, a link"
                aria-label="Thought"
                value={thought}
                autoFocus
                onChange={(event) => setThought(event.target.value)}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" type="submit" disabled={saving || !thought.trim()}>
                  Save to Inbox
                </Button>
                <Button type="button" onClick={() => setPanel("menu")}>
                  Back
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
              <p className="px-3 pt-3 text-sm text-muted">Stays in Inbox until you open it and give it a title.</p>
            </div>
          )}
        </Modal>
      ) : null}
    </>
  );
}
