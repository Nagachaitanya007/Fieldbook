import { Link, useNavigate } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { Check, FileText, Image, Inbox, Mic, Pin, Settings, Trash2, Video } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { displayTitle, firstLine } from "@/fieldbook/format";
import { attachmentsFor, filterNotes, snippet, sortHome, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import type { KindFilter, Note } from "@/fieldbook/types";
import { Button, EmptyCopy, Modal, fieldClass } from "./ui";
import { VoiceHold } from "./voice";

const KINDS: { id: KindFilter; label: string }[] = [
  { id: "voice", label: "Voice" },
  { id: "photo", label: "Photo" },
  { id: "video", label: "Video" },
  { id: "file", label: "File" },
];

function KindIcon({ noteId }: { noteId: string }) {
  const attachments = useFieldbook((state) => state.attachments);
  const rows = attachmentsFor(attachments, noteId);
  return (
    <span className="inline-flex items-center gap-1 text-muted">
      {rows.some((row) => row.kind === "voice") ? <Mic className="size-4" aria-label="Has voice" /> : null}
      {rows.some((row) => row.kind === "photo") ? <Image className="size-4" aria-label="Has photo" /> : null}
      {rows.some((row) => row.kind === "video") ? <Video className="size-4" aria-label="Has video" /> : null}
      {rows.some((row) => row.kind === "file") ? <FileText className="size-4" aria-label="Has file" /> : null}
    </span>
  );
}

export function NoteRows({ notes, query }: { notes: Note[]; query: string }) {
  const attachments = useFieldbook((state) => state.attachments);
  const selected = useFieldbook((state) => state.selected);
  const toggleSelected = useFieldbook((state) => state.toggleSelected);
  if (!notes.length) return null;
  return (
    <ul>
      {notes.map((note) => {
        const rows = attachmentsFor(attachments, note.id);
        const on = selected.includes(note.id);
        return (
          <li key={note.id} className="flex items-stretch border-b border-line">
            <button
              type="button"
              className="hidden w-12 shrink-0 place-items-center lg:grid"
              aria-pressed={on}
              aria-label={on ? "Deselect note" : "Select note"}
              onClick={() => toggleSelected(note.id)}
            >
              <span className={`grid size-5 place-items-center rounded-sm border ${on ? "border-accent bg-accent text-accent-fg" : "border-line"}`}>
                {on ? <Check className="size-3.5" /> : null}
              </span>
            </button>
            <Link
              to="/note/$noteId"
              params={{ noteId: note.id }}
              className="flex min-h-16 min-w-0 flex-1 flex-col justify-center py-3 pr-4"
            >
              <span className="flex items-center gap-2">
                {note.pinned.value ? <Pin className="size-4 shrink-0" aria-label="Pinned" /> : null}
                <span className="truncate font-medium">{displayTitle(note)}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                {note.tag.value ? <span>{note.tag.value}</span> : null}
                {note.inbox ? <span>Inbox</span> : null}
                <span className="tabular-nums">{formatDistanceToNow(note.lastOpenedAt ?? note.updatedAt, { addSuffix: true })}</span>
                <KindIcon noteId={note.id} />
              </span>
              {snippet(note, rows, query) ? <span className="mt-1 line-clamp-2 text-sm text-pretty text-muted">{snippet(note, rows, query)}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NoteBrowser({ hero = false }: { hero?: boolean }) {
  const navigate = useNavigate();
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const query = useFieldbook((state) => state.query);
  const tag = useFieldbook((state) => state.tag);
  const kinds = useFieldbook((state) => state.kinds);
  const setQuery = useFieldbook((state) => state.setQuery);
  const setTag = useFieldbook((state) => state.setTag);
  const toggleKind = useFieldbook((state) => state.toggleKind);
  const selected = useFieldbook((state) => state.selected);
  const clearSelected = useFieldbook((state) => state.clearSelected);
  const bulkTag = useFieldbook((state) => state.bulkTag);
  const softDelete = useFieldbook((state) => state.softDelete);
  const createNote = useFieldbook((state) => state.createNote);
  const addAttachment = useFieldbook((state) => state.addAttachment);
  const focusSearch = useFieldbook((state) => state.focusSearch);
  const inputRef = useRef<HTMLInputElement>(null);
  const [tagDraft, setTagDraft] = useState("");
  const [confirm, setConfirm] = useState(false);
  const tags = tagCounts(notes);

  useEffect(() => {
    if (focusSearch) inputRef.current?.focus();
  }, [focusSearch]);

  const filtered = useMemo(
    () => sortHome(filterNotes(notes, attachments, { query, tag, kinds }), query),
    [notes, attachments, query, tag, kinds],
  );
  const pinned = !query.trim() ? filtered.filter((note) => note.pinned.value) : [];
  const opened = !query.trim() ? filtered.filter((note) => !note.pinned.value) : filtered;
  const activeCount = notes.filter((note) => note.deletedAt.value == null).length;

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-start justify-between gap-3 px-4 pt-5">
        <div>
          {hero ? (
            <>
              <h1 className="font-serif text-4xl leading-none text-balance">Fieldbook</h1>
              <p className="mt-2 text-muted">Facts you will need again.</p>
            </>
          ) : (
            <h1 className="font-serif text-2xl">Notes</h1>
          )}
        </div>
        <div className="flex">
          <Link to="/trash" aria-label="Recently deleted" className="grid size-12 place-items-center rounded-md">
            <Trash2 />
          </Link>
          <Link to="/settings" aria-label="Settings" className="grid size-12 place-items-center rounded-md">
            <Settings />
          </Link>
        </div>
      </header>

      <div className="px-4 pt-4">
        <label className="sr-only" htmlFor={hero ? "search-hero" : "search-col"}>
          Search notes
        </label>
        <input
          id={hero ? "search-hero" : "search-col"}
          ref={inputRef}
          className={`${fieldClass} min-h-14 text-lg`}
          type="search"
          enterKeyHint="search"
          placeholder="Search a size, a serial, a name"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="px-4 pt-3">
        <VoiceHold
          label="Hold to talk"
          hint="A voice note, plus a transcript you can fix."
          onClip={async (blob, transcript, mime) => {
            const title = firstLine(transcript, 60) || "Voice note";
            const note = await createNote(title);
            await addAttachment({
              noteId: note.id,
              kind: "voice",
              name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
              mime,
              blob,
              transcript,
            });
            void navigate({ to: "/note/$noteId", params: { noteId: note.id } });
          }}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 pt-3">
        {KINDS.map((item) => {
          const on = kinds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${on ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`}
              onClick={() => toggleKind(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 pt-2 xl:hidden">
        <button
          type="button"
          className={`min-h-11 shrink-0 rounded-full border px-4 text-sm ${tag === null ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`}
          onClick={() => setTag(null)}
        >
          All tags
        </button>
        {tags.map((item) => (
          <button
            key={item.tag}
            type="button"
            className={`min-h-11 shrink-0 rounded-full border px-4 text-sm ${tag === item.tag ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`}
            onClick={() => setTag(tag === item.tag ? null : item.tag)}
          >
            {item.tag}
            <span className="ml-2 tabular-nums">{item.count}</span>
          </button>
        ))}
        <Link to="/tags" className="grid min-h-11 shrink-0 place-items-center rounded-full border border-line bg-card px-4 text-sm">
          Rename
        </Link>
      </div>

      {selected.length > 0 ? (
        <div className="mx-4 mt-3 hidden flex-col gap-2 rounded-lg border border-line bg-card p-3 lg:flex">
          <p className="font-medium tabular-nums">{selected.length} selected</p>
          <div className="flex flex-wrap gap-2">
            <input
              className={`${fieldClass} max-w-xs`}
              list="bulk-tags"
              value={tagDraft}
              placeholder="Tag"
              aria-label="Tag for selected notes"
              onChange={(event) => setTagDraft(event.target.value)}
            />
            <datalist id="bulk-tags">
              {tags.map((item) => (
                <option key={item.tag} value={item.tag} />
              ))}
            </datalist>
            <Button
              variant="primary"
              onClick={() => {
                void bulkTag(selected, tagDraft);
                setTagDraft("");
              }}
            >
              Apply tag
            </Button>
            <Button variant="danger" onClick={() => setConfirm(true)}>
              Delete
            </Button>
            <Button onClick={clearSelected}>Clear</Button>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        {activeCount === 0 ? (
          <EmptyCopy title="Nothing filed yet." body="Type the fact, or photograph the label." />
        ) : filtered.length === 0 ? (
          <EmptyCopy title="No match." body="Try a serial, a caption, or the words from a voice note." />
        ) : query.trim() ? (
          <NoteRows notes={filtered} query={query} />
        ) : (
          <>
            {pinned.length ? (
              <section>
                <h2 className="px-4 pb-1 text-sm font-medium text-muted">Pinned</h2>
                <NoteRows notes={pinned} query="" />
              </section>
            ) : null}
            <section>
              <h2 className="px-4 pb-1 pt-4 text-sm font-medium text-muted">Last opened</h2>
              {opened.length ? <NoteRows notes={opened} query="" /> : <p className="px-4 text-sm text-muted">Open a note and it will settle here.</p>}
            </section>
          </>
        )}
      </div>

      {activeCount === 0 ? (
        <div className="px-4 pb-6">
          <Link to="/new" className="inline-flex min-h-12 items-center justify-center rounded-md bg-accent px-4 font-medium text-accent-fg">
            New note
          </Link>
        </div>
      ) : null}

      {hero ? (
        <p className="px-4 pb-4 text-sm text-muted">
          <Link to="/inbox" className="inline-flex min-h-11 items-center gap-2">
            <Inbox className="size-4" aria-hidden="true" /> Inbox
          </Link>
        </p>
      ) : null}

      {confirm ? (
        <Modal title="Delete selected notes?" onClose={() => setConfirm(false)}>
          <p>They stay in recently deleted for 30 days.</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                void softDelete(selected);
                setConfirm(false);
              }}
            >
              Delete
            </Button>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
