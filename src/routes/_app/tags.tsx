import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BackLink, EmptyCopy, fieldClass } from "@/components/fieldbook/ui";
import { tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/tags")({
  component: TagsPage,
});

function TagsPage() {
  const navigate = useNavigate();
  const notes = useFieldbook((state) => state.notes);
  const setTag = useFieldbook((state) => state.setTag);
  const renameTag = useFieldbook((state) => state.renameTag);
  const tags = tagCounts(notes);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  return (
    <main>
      <header className="flex items-center gap-2 px-2 pt-4">
        <BackLink />
        <h1 className="text-2xl font-semibold">Tags</h1>
      </header>
      <p className="px-4 pt-2 text-pretty text-muted">One tag per note. Renaming updates every note that uses it.</p>
      {tags.length ? (
        <ul className="mt-4">
          {tags.map((item) => (
            <li key={item.tag} className="border-b border-line px-4 py-3">
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between text-left"
                onClick={() => {
                  setTag(item.tag);
                  void navigate({ to: "/" });
                }}
              >
                <span className="font-medium">{item.tag}</span>
                <span className="tabular-nums text-muted">{item.count}</span>
              </button>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const next = drafts[item.tag] ?? item.tag;
                  void renameTag(item.tag, next);
                }}
              >
                <input
                  className={fieldClass}
                  aria-label={`Rename ${item.tag}`}
                  value={drafts[item.tag] ?? item.tag}
                  onChange={(event) => setDrafts((current) => ({ ...current, [item.tag]: event.target.value }))}
                />
                <button type="submit" className="min-h-12 shrink-0 rounded-md border border-line bg-card px-4 font-medium">
                  Rename
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyCopy title="No tags yet." body="Add one tag on a note when you want to find that kind of fact again." />
      )}
    </main>
  );
}
