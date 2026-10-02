import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { displayTitle } from "@/fieldbook/format";
import { pinnedNotes, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";

export function Sidebar() {
  const navigate = useNavigate();
  const notes = useFieldbook((state) => state.notes);
  const tag = useFieldbook((state) => state.tag);
  const setTag = useFieldbook((state) => state.setTag);
  const renameTag = useFieldbook((state) => state.renameTag);
  const tags = tagCounts(notes);
  const pinned = pinnedNotes(notes);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col overflow-y-auto border-r border-line px-4 py-6 lg:flex">
      <Link to="/" className="font-serif text-3xl leading-none" onClick={() => setTag(null)}>
        Fieldbook
      </Link>
      <p className="mt-2 text-sm text-muted">Facts you will need again.</p>

      <h2 className="mt-8 text-sm font-medium text-muted">Tags</h2>
      <ul className="mt-2">
        <li>
          <button
            type="button"
            className={`flex min-h-12 w-full items-center rounded-md px-2 text-left ${tag === null ? "bg-card font-medium" : ""}`}
            onClick={() => {
              setTag(null);
              void navigate({ to: "/" });
            }}
          >
            All notes
          </button>
        </li>
        {tags.map((item) => (
          <li key={item.tag} className="mt-1">
            {editing === item.tag ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void renameTag(item.tag, draft);
                  setEditing(null);
                }}
              >
                <input
                  className="min-h-12 w-full rounded-md border border-line bg-card px-2"
                  value={draft}
                  aria-label={`Rename ${item.tag}`}
                  autoFocus
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => {
                    void renameTag(item.tag, draft);
                    setEditing(null);
                  }}
                />
              </form>
            ) : (
              <div className="flex items-center">
                <button
                  type="button"
                  className={`flex min-h-12 min-w-0 flex-1 items-center justify-between rounded-md px-2 text-left ${tag === item.tag ? "bg-card font-medium" : ""}`}
                  onClick={() => {
                    setTag(item.tag);
                    void navigate({ to: "/" });
                  }}
                >
                  <span className="truncate">{item.tag}</span>
                  <span className="tabular-nums text-muted">{item.count}</span>
                </button>
                <button
                  type="button"
                  className="min-h-12 px-2 text-sm text-muted"
                  onClick={() => {
                    setEditing(item.tag);
                    setDraft(item.tag);
                  }}
                >
                  Rename
                </button>
              </div>
            )}
          </li>
        ))}
        {!tags.length ? <li className="px-2 pt-2 text-sm text-muted">Tags show up when a note has one.</li> : null}
      </ul>

      <h2 className="mt-8 text-sm font-medium text-muted">Pinned</h2>
      <ul className="mt-2">
        {pinned.map((note) => (
          <li key={note.id}>
            <Link to="/note/$noteId" params={{ noteId: note.id }} className="flex min-h-12 items-center truncate rounded-md px-2">
              {displayTitle(note)}
            </Link>
          </li>
        ))}
        {!pinned.length ? <li className="px-2 text-sm text-muted">Pin anything you need in a hurry.</li> : null}
      </ul>
    </aside>
  );
}
