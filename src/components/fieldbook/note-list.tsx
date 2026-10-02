import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Inbox, Mic, Plus, Search, Settings, SlidersHorizontal, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "@/fieldbook/db";
import { firstLine } from "@/fieldbook/format";
import { filterNotes, isActive, sortHome, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import type { Attachment, KindFilter, Note } from "@/fieldbook/types";

const KINDS: { id: KindFilter; label: string }[] = [
  { id: "voice", label: "Voice" },
  { id: "photo", label: "Photo" },
  { id: "video", label: "Video" },
  { id: "file", label: "File" },
];

function cardTitle(note: Note): string {
  return note.title.value.trim() || firstLine(note.body.value, 80) || "Untitled";
}

function cardBody(note: Note): string {
  const title = note.title.value.trim();
  const body = note.body.value
    .replace(/^\s*#\s+/gm, "")
    .replace(/\*\*/g, "")
    .trim();
  if (!body) return "";
  if (!title) {
    const lines = body.split("\n").map((line) => line.trim()).filter(Boolean);
    return lines.slice(1).join("\n");
  }
  return body;
}

function cardDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Cover({ blobId, rotation }: { blobId: string; rotation: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let dead = false;
    let current = "";
    void db.getBlob(blobId).then((blob) => {
      if (!blob || dead) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    });
    return () => {
      dead = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [blobId]);
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      className="cover w-full object-cover"
      style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
    />
  );
}

function NoteCard({ note, attachments }: { note: Note; attachments: Attachment[] }) {
  const rows = attachments.filter((row) => row.noteId === note.id);
  const photo = rows.find((row) => row.kind === "photo" && row.blobId);
  const voice = rows.some((row) => row.kind === "voice");
  const body = cardBody(note);
  return (
    <Link
      to="/note/$noteId"
      params={{ noteId: note.id }}
      className="mb-3 block break-inside-avoid overflow-hidden rounded-xl bg-card shadow-card transition-shadow duration-150 hover:shadow-lift"
    >
      {photo?.blobId ? <Cover blobId={photo.blobId} rotation={photo.rotation} /> : null}
      <div className="p-3.5">
        <p className="line-clamp-3 text-base leading-snug font-semibold text-ink">{cardTitle(note)}</p>
        {body ? <p className="mt-1.5 line-clamp-6 text-sm leading-relaxed whitespace-pre-wrap text-muted">{body}</p> : null}
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
          {voice ? <Mic className="size-3.5" aria-label="Has voice" /> : null}
          <span className="tabular-nums">{cardDate(note.updatedAt)}</span>
        </p>
      </div>
    </Link>
  );
}

export function NoteBoard() {
  const navigate = useNavigate();
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const query = useFieldbook((state) => state.query);
  const tag = useFieldbook((state) => state.tag);
  const kinds = useFieldbook((state) => state.kinds);
  const setQuery = useFieldbook((state) => state.setQuery);
  const setTag = useFieldbook((state) => state.setTag);
  const setKinds = useFieldbook((state) => state.setKinds);
  const focusSearch = useFieldbook((state) => state.focusSearch);
  const createNote = useFieldbook((state) => state.createNote);
  const armBodyFocus = useFieldbook((state) => state.armBodyFocus);
  const inboxCount = notes.filter((note) => note.inbox && isActive(note)).length;
  const tags = tagCounts(notes);
  const inputRef = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState(false);
  const [menu, setMenu] = useState(false);
  const kindValue = kinds.length === 1 ? kinds[0] : "";
  const filtering = Boolean(query.trim() || tag || kinds.length);

  useEffect(() => {
    if (!focusSearch) return;
    inputRef.current?.focus();
  }, [focusSearch]);

  const visible = useMemo(() => {
    const matched = filterNotes(notes, attachments, { query, tag, kinds });
    const browsing = !query.trim() && !tag && kinds.length === 0;
    const rows = browsing ? matched.filter((note) => !note.inbox) : matched;
    return sortHome(rows, query);
  }, [notes, attachments, query, tag, kinds]);

  async function startNote() {
    const note = await createNote("");
    armBodyFocus(note.id);
    await navigate({ to: "/note/$noteId", params: { noteId: note.id } });
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pt-8 pb-28 sm:px-8 sm:pt-10">
      <h1 className="text-3xl font-bold tracking-tight">Notes</h1>

      <div className="mt-5 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            className="h-12 w-full rounded-full bg-sunken pr-12 pl-12 text-base text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="search"
            enterKeyHint="search"
            placeholder="Search notes"
            aria-label="Search notes"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            className={`absolute top-1 right-1 grid size-10 place-items-center rounded-full ${tag || kinds.length ? "text-ink" : "text-muted"}`}
            aria-pressed={filters || Boolean(tag || kinds.length)}
            aria-label="Filter"
            onClick={() => setFilters((open) => !open)}
          >
            <SlidersHorizontal className="size-5" />
          </button>
        </div>
        <div className="relative">
          <button
            type="button"
            className="grid size-12 place-items-center rounded-full bg-sunken text-ink"
            aria-label="More"
            aria-expanded={menu}
            onClick={() => setMenu((open) => !open)}
          >
            <Ellipsis aria-hidden="true" />
          </button>
          {menu ? (
            <>
              <button type="button" className="fixed inset-0 z-10" aria-label="Close menu" onClick={() => setMenu(false)} />
              <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl bg-card py-1 shadow-float">
                <Link to="/inbox" className="flex min-h-12 items-center justify-between px-4 hover:bg-sunken" onClick={() => setMenu(false)}>
                  <span className="inline-flex items-center gap-2">
                    <Inbox className="size-4" aria-hidden="true" /> Inbox
                  </span>
                  {inboxCount > 0 ? <span className="tabular-nums text-muted">{inboxCount}</span> : null}
                </Link>
                <Link to="/trash" className="flex min-h-12 items-center gap-2 px-4 hover:bg-sunken" onClick={() => setMenu(false)}>
                  <Trash2 className="size-4" aria-hidden="true" /> Recently deleted
                </Link>
                <Link to="/settings" className="flex min-h-12 items-center gap-2 px-4 hover:bg-sunken" onClick={() => setMenu(false)}>
                  <Settings className="size-4" aria-hidden="true" /> Settings
                </Link>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {filters ? (
        <div className="mt-3 grid gap-2 rounded-xl bg-card p-3 shadow-card sm:grid-cols-2">
          <label className="block text-sm text-muted">
            Tag
            <select
              className="mt-1 h-11 w-full rounded-md bg-sunken px-2 text-ink"
              aria-label="Filter by tag"
              value={tag ?? ""}
              onChange={(event) => setTag(event.target.value || null)}
            >
              <option value="">Any</option>
              {tags.map((item) => (
                <option key={item.tag} value={item.tag}>
                  {item.tag}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-muted">
            With
            <select
              className="mt-1 h-11 w-full rounded-md bg-sunken px-2 text-ink"
              aria-label="Filter by attachment"
              value={kindValue}
              onChange={(event) => {
                const value = event.target.value as KindFilter | "";
                setKinds(value ? [value] : []);
              }}
            >
              <option value="">Anything</option>
              {KINDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      <button
        type="button"
        className="mt-4 hidden min-h-14 w-full items-center rounded-xl bg-card px-5 text-left text-muted shadow-card md:flex"
        onClick={() => void startNote()}
      >
        Take a note…
      </button>

      {visible.length ? (
        <div className="mt-4 columns-2 gap-3 md:columns-3 xl:columns-4">
          {visible.map((note) => (
            <NoteCard key={note.id} note={note} attachments={attachments} />
          ))}
        </div>
      ) : (
        <div className="grid flex-1 place-items-center">
          <p className="text-muted">{filtering ? "No matching notes." : "No notes"}</p>
        </div>
      )}

      <button type="button" className="fab grid size-14 place-items-center rounded-full bg-accent text-accent-fg shadow-float md:hidden" aria-label="New note" onClick={() => void startNote()}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}
