import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BackLink, EmptyCopy, fieldClass } from "@/components/fieldbook/ui";
import { db } from "@/fieldbook/db";
import { attachmentsFor, isActive } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField, type Attachment, type Note } from "@/fieldbook/types";

export const Route = createFileRoute("/_app/inbox")({
  component: InboxPage,
});

function captureText(note: Note, attachments: Attachment[]): string {
  const body = note.body.value.trim();
  if (body) return body;
  const rows = attachmentsFor(attachments, note.id);
  const voice = rows.find((row) => row.kind === "voice" && row.transcript.trim());
  if (voice) return voice.transcript.trim();
  const photo = rows.find((row) => row.kind === "photo");
  if (photo) return photo.caption.trim() || photo.ocrText.trim() || "";
  const link = rows.find((row) => row.kind === "link");
  if (link) return link.linkTitle || link.linkUrl || "Link";
  const file = rows[0];
  if (file) return file.name || file.kind;
  return "";
}

function PhotoStrip({ rows }: { rows: Attachment[] }) {
  const photos = rows.filter((row) => row.kind === "photo" && row.blobId).slice(0, 4);
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let dead = false;
    const current: string[] = [];
    void Promise.all(
      photos.map(async (row) => {
        if (!row.blobId) return "";
        const blob = await db.getBlob(row.blobId);
        if (!blob) return "";
        const url = URL.createObjectURL(blob);
        current.push(url);
        return url;
      }),
    ).then((next) => {
      if (dead) {
        next.forEach((url) => url && URL.revokeObjectURL(url));
        return;
      }
      setUrls(next.filter(Boolean));
    });
    return () => {
      dead = true;
      current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photos.map((row) => row.blobId).join("|")]);
  if (!urls.length) return null;
  return (
    <div className="mb-3 flex gap-2 overflow-x-auto">
      {urls.map((url) => (
        <img key={url} src={url} alt="" className="h-20 w-20 shrink-0 rounded-md object-cover" />
      ))}
    </div>
  );
}

function QuickName({ note }: { note: Note }) {
  const patchNote = useFieldbook((state) => state.patchNote);
  const setBanner = useFieldbook((state) => state.setBanner);
  const [value, setValue] = useState(note.title.value);

  function commit() {
    const next = value.trim().slice(0, 80);
    if (next === note.title.value.trim()) return;
    void patchNote(note.id, (row, now) => {
      row.title = bumpField(row.title, next, now);
      if (next) row.inbox = false;
    });
    if (next) setBanner("Saved to your notes.");
  }

  return (
    <input
      className={fieldClass}
      placeholder="Name it"
      aria-label="Name this capture"
      value={value}
      maxLength={80}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

function InboxPage() {
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const rows = notes
    .filter((note) => note.inbox && isActive(note))
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <main>
      <header className="flex items-center gap-2 px-2 pt-4">
        <BackLink />
        <h1 className="text-2xl font-semibold">Inbox</h1>
      </header>
      <p className="px-4 pt-2 text-pretty text-muted">Name a capture to move it onto your notes.</p>
      {rows.length ? (
        <ul className="mx-auto mt-4 max-w-lg space-y-3 px-4 pb-10">
          {rows.map((note) => {
            const attached = attachmentsFor(attachments, note.id);
            const text = captureText(note, attachments);
            return (
              <li key={note.id} className="rounded-lg border border-line bg-card px-4 py-4">
                <QuickName note={note} />
                <Link to="/note/$noteId" params={{ noteId: note.id }} className="mt-3 block">
                  <PhotoStrip rows={attached} />
                  {text ? <p className="line-clamp-6 whitespace-pre-wrap text-lg leading-relaxed">{text}</p> : attached.some((row) => row.kind === "photo") ? null : <p className="text-muted">Open to keep writing.</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyCopy title="No captures." body="Use Capture on the notes screen. Name it there, or leave it blank and name it here." />
      )}
    </main>
  );
}
