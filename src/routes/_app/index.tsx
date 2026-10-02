import { createFileRoute } from "@tanstack/react-router";
import { NoteBoard } from "@/components/fieldbook/note-list";

export const Route = createFileRoute("/_app/")({
  component: HomePage,
});

function HomePage() {
  return <NoteBoard />;
}
