import { createFileRoute } from "@tanstack/react-router";
import { BackLink, Button, EmptyCopy } from "@/components/fieldbook/ui";
import { daysLeft, displayTitle } from "@/fieldbook/format";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/trash")({
  component: TrashPage,
});

function TrashPage() {
  const notes = useFieldbook((state) => state.notes);
  const restore = useFieldbook((state) => state.restore);
  const purgeOne = useFieldbook((state) => state.purgeOne);
  const deleted = notes
    .filter((note) => note.deletedAt.value != null)
    .sort((a, b) => (b.deletedAt.value ?? 0) - (a.deletedAt.value ?? 0));

  return (
    <main>
      <header className="flex items-center gap-2 px-2 pt-4">
        <BackLink />
        <h1 className="text-2xl font-semibold">Recently deleted</h1>
      </header>
      <p className="px-4 pt-2 text-pretty text-muted">Notes stay here for 30 days, then they are removed from this device.</p>
      {deleted.length ? (
        <ul className="mt-4">
          {deleted.map((note) => (
            <li key={note.id} className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{displayTitle(note)}</p>
                <p className="text-sm text-muted tabular-nums">{daysLeft(note.deletedAt.value ?? Date.now())} days left</p>
              </div>
              <Button onClick={() => void restore(note.id)}>Restore</Button>
              <Button variant="danger" onClick={() => void purgeOne(note.id)}>
                Delete now
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyCopy title="Nothing deleted." body="Deleted notes wait here for 30 days." />
      )}
    </main>
  );
}
