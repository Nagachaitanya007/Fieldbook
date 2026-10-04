import { createFileRoute } from "@tanstack/react-router";
import { NoteBoard } from "@/components/fieldbook/note-list";

export const Route = createFileRoute("/_app/")({
  component: HomePage,
});

function HomePage() {
  return (
    <>
      <div className="lg:hidden">
        <NoteBoard />
      </div>
      <div className="hidden h-full min-h-dvh place-items-center px-10 lg:grid">
        <div className="max-w-sm text-center">
          <p className="text-2xl font-semibold">Your notes</p>
          <p className="mt-2 text-pretty text-muted">Select a note on the left, or take a new one. It opens here.</p>
        </div>
      </div>
    </>
  );
}
