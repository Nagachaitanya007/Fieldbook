import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { fieldClass } from "@/components/fieldbook/ui";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/new")({
  component: NewNotePage,
});

function NewNotePage() {
  const navigate = useNavigate();
  const createNote = useFieldbook((state) => state.createNote);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  async function save() {
    const name = title.trim();
    if (!name || busy) return;
    setBusy(true);
    const note = await createNote(name);
    await navigate({ to: "/note/$noteId", params: { noteId: note.id } });
  }

  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col justify-center px-5 py-10">
      <p className="text-sm font-medium text-muted">New note</p>
      <h1 className="mt-2 font-serif text-4xl text-balance">Name the fact</h1>
      <p className="mt-3 text-pretty text-muted">Then write it, or photograph the label.</p>
      <form
        className="mt-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="sr-only" htmlFor="new-title">
          Title
        </label>
        <input
          id="new-title"
          ref={ref}
          className={`${fieldClass} min-h-14 font-serif text-2xl`}
          value={title}
          placeholder="Boiler serial, gate code, filter size"
          onChange={(event) => setTitle(event.target.value)}
        />
        <button
          type="submit"
          className="mt-4 min-h-12 rounded-md bg-accent px-4 font-medium text-accent-fg disabled:opacity-50"
          disabled={!title.trim() || busy}
        >
          Continue
        </button>
      </form>
    </main>
  );
}
