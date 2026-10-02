import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { NoteRows } from "@/components/fieldbook/note-list";
import { EmptyCopy, iconBtn } from "@/components/fieldbook/ui";
import { isActive, sortHome } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/inbox")({
  component: InboxPage,
});

function InboxPage() {
  const notes = useFieldbook((state) => state.notes);
  const rows = sortHome(
    notes.filter((note) => note.inbox && isActive(note)),
    "",
  );

  return (
    <main>
      <header className="flex items-center gap-2 px-2 pt-4">
        <Link to="/" aria-label="Back" className={iconBtn}>
          <ArrowLeft />
        </Link>
        <h1 className="font-serif text-3xl">Inbox</h1>
      </header>
      <p className="px-4 pt-2 text-pretty text-muted">Paste or drop a photo, PDF, link, or sentence while no note is open. It lands here.</p>
      {rows.length ? (
        <div className="mt-4">
          <NoteRows notes={rows} query="" />
        </div>
      ) : (
        <EmptyCopy title="Inbox is clear." body="Share something in, or paste it. Fieldbook will hold it until you file it." />
      )}
    </main>
  );
}
