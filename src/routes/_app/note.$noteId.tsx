import { createFileRoute } from "@tanstack/react-router";
import { Editor } from "@/components/fieldbook/editor";

export const Route = createFileRoute("/_app/note/$noteId")({
  component: NotePage,
});

function NotePage() {
  const { noteId } = Route.useParams();
  return <Editor noteId={noteId} />;
}
