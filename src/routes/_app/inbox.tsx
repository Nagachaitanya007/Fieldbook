import { Link, createFileRoute } from "@tanstack/react-router";
import { BackLink, EmptyCopy } from "@/components/fieldbook/ui";
import { attachmentsFor, isActive } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import type { Attachment, Note } from "@/fieldbook/types";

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
  if (photo) return photo.caption.trim() || photo.ocrText.trim() || "Photo";
  const link = rows.find((row) => row.kind === "link");
  if (link) return link.linkTitle || link.linkUrl || "Link";
  const file = rows[0];
  if (file) return file.name || file.kind;
  return "Empty capture";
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
      <p className="px-4 pt-2 text-pretty text-muted">Untitled captures. Open one to keep writing.</p>
      {rows.length ? (
        <ul className="mx-auto mt-4 max-w-lg px-4 pb-10">
          {rows.map((note) => (
            <li key={note.id} className="-mt-2 first:mt-0">
              <Link
                to="/note/$noteId"
                params={{ noteId: note.id }}
                className="block rounded-lg border border-line bg-card px-4 py-5"
              >
                <p className="line-clamp-6 whitespace-pre-wrap text-lg leading-relaxed">{captureText(note, attachments)}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyCopy title="No captures." body="Use Capture on the notes screen. A thought, photo, or voice note lands here untitled." />
      )}
    </main>
  );
}
