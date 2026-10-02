import { Link, createFileRoute } from "@tanstack/react-router";
import { NoteBrowser } from "@/components/fieldbook/note-list";
import { useWide } from "@/components/fieldbook/ui";

export const Route = createFileRoute("/_app/")({
  component: HomePage,
});

function HomePage() {
  const wide = useWide();
  if (wide) {
    return (
      <div className="flex min-h-dvh flex-col justify-center px-8 py-10 lg:px-12">
        <p className="max-w-xl font-serif text-4xl text-balance">Type the fact, or photograph the label.</p>
        <p className="mt-3 max-w-md text-pretty text-muted">
          Search the list, or start with a title. Paste a photo, PDF, link, or sentence and it files itself.
        </p>
        <Link to="/new" className="mt-6 inline-flex min-h-12 w-fit items-center rounded-md bg-accent px-4 font-medium text-accent-fg">
          New note
        </Link>
      </div>
    );
  }
  return <NoteBrowser hero />;
}
