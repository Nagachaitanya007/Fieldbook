import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ConflictCards } from "@/components/fieldbook/conflicts";
import { EmptyCopy, iconBtn } from "@/components/fieldbook/ui";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/conflicts")({
  component: ConflictsPage,
});

function ConflictsPage() {
  const count = useFieldbook((state) => state.conflicts.length);
  return (
    <main className="px-4 py-4">
      <header className="flex items-center gap-2">
        <Link to="/" aria-label="Back" className={iconBtn}>
          <ArrowLeft />
        </Link>
        <h1 className="font-serif text-3xl">Choose a copy</h1>
      </header>
      <p className="mt-3 max-w-xl text-pretty text-muted">
        If the same note field changes in two places, Fieldbook keeps both and waits. It never overwrites one with the other.
      </p>
      <div className="mt-4">{count ? <ConflictCards /> : <EmptyCopy title="No choices waiting." body="A sync packet or an imported zip will ask here if a field diverged." />}</div>
    </main>
  );
}
