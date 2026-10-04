import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { BookOpen, ChefHat, Ellipsis, Inbox, Luggage, Mic, NotebookPen, Plus, Search, Settings, ShoppingBasket, SlidersHorizontal, StickyNote, Trash2, Users } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { db } from "@/fieldbook/db";
import { firstLine, plainNoteText } from "@/fieldbook/format";
import { journalTitle, modeLabel, noteMode, openCount } from "@/fieldbook/modes";
import { filterNotes, isActive, sortHome, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import { ThemeRow, ThemeSwitch } from "@/fieldbook/theme";
import type { Attachment, KindFilter, Note, NoteMode } from "@/fieldbook/types";
import { Modal, Button } from "@/components/fieldbook/ui";
import { CaptureButton } from "@/components/fieldbook/capture";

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
  const mode = noteMode(note);
  if (mode === "groceries" || mode === "packing") {
    return "";
  }
  const title = note.title.value.trim();
  const body = plainNoteText(note.body.value);
  if (!body) return "";
  if (!title) {
    const lines = body.split("\n").map((line) => line.trim()).filter(Boolean);
    return lines.slice(1).join("\n");
  }
  return body;
}

function cardMeta(note: Note): string {
  const mode = noteMode(note);
  const date = cardDate(note.updatedAt);
  if (mode === "groceries" || mode === "packing") {
    const left = openCount(note.body.value);
    return `${modeLabel(mode)} · ${left ? `${left} left` : "All done"}`;
  }
  if (mode === "note") return date;
  return `${modeLabel(mode)} · ${date}`;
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

function DeleteNote({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const softDelete = useFieldbook((state) => state.softDelete);
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });

  return (
    <>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-full text-muted"
        aria-label={`Delete ${title}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
      {open ? (
        <Modal title="Delete this note?" onClose={() => setOpen(false)}>
          <p className="text-pretty">It stays in recently deleted for 30 days. {title}</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                setOpen(false);
                const openId = path.startsWith("/note/") ? decodeURIComponent(path.slice("/note/".length)) : "";
                void softDelete([id]);
                if (openId === id) void navigate({ to: "/", replace: true });
              }}
            >
              Delete
            </Button>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

const NoteCard = memo(function NoteCard({ note, attachments }: { note: Note; attachments: Attachment[] }) {
  const rows = attachments.filter((row) => row.noteId === note.id);
  const photo = rows.find((row) => row.kind === "photo" && row.blobId);
  const voice = rows.some((row) => row.kind === "voice");
  const body = cardBody(note);
  const title = cardTitle(note);
  return (
    <article className="board-card mb-3 break-inside-avoid overflow-hidden rounded-xl bg-card shadow-card transition-[box-shadow] duration-150 hover:shadow-lift">
      <Link to="/note/$noteId" params={{ noteId: note.id }} className="block">
        {photo?.blobId ? <Cover blobId={photo.blobId} rotation={photo.rotation} /> : null}
        <div className="px-3.5 pt-3.5">
          <p className="line-clamp-3 text-base leading-snug font-semibold text-ink">{title}</p>
          {body ? <p className="mt-1.5 line-clamp-6 text-sm leading-relaxed whitespace-pre-wrap text-muted">{body}</p> : null}
        </div>
      </Link>
      <div className="flex items-center gap-1 pr-1 pl-3.5">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 py-2 text-sm text-muted">
          {voice ? <Mic className="size-3.5" aria-label="Has voice" /> : null}
          <span className="truncate tabular-nums">{cardMeta(note)}</span>
        </p>
        <DeleteNote id={note.id} title={title} />
      </div>
    </article>
  );
});

function useStartNote() {
  const navigate = useNavigate();
  const router = useRouter();
  const armBodyFocus = useFieldbook((state) => state.armBodyFocus);
  const creating = useRef(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    void router.preloadRoute({ to: "/note/$noteId", params: { noteId: "0" } }).catch(() => {});
  }, [router]);

  function startNote(mode: NoteMode = "note") {
    if (creating.current) return;
    creating.current = true;
    setOpening(true);
    const state = useFieldbook.getState();
    if (mode === "journal") {
      const title = journalTitle();
      const existing = state.notes.find((note) => noteMode(note) === "journal" && note.title.value === title && note.deletedAt.value == null);
      if (existing) {
        state.armBodyFocus(existing.id);
        void navigate({ to: "/note/$noteId", params: { noteId: existing.id } }).finally(() => {
          creating.current = false;
          setOpening(false);
        });
        return;
      }
    }
    const title =
      mode === "journal"
        ? journalTitle()
        : mode === "groceries"
          ? "Groceries"
          : mode === "packing"
            ? "Packing"
            : mode === "meeting"
              ? "Meeting"
              : mode === "recipe"
                ? "Recipe"
                : mode === "reading"
                  ? "Reading"
                  : "";
    const note = state.createNote(title, false, mode);
    armBodyFocus(note.id);
    void navigate({ to: "/note/$noteId", params: { noteId: note.id } }).finally(() => {
      creating.current = false;
      setOpening(false);
    });
  }

  return { opening, startNote };
}

const CREATE_MODES: { id: NoteMode; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "note", label: "Note", icon: StickyNote },
  { id: "groceries", label: "Groceries", icon: ShoppingBasket },
  { id: "packing", label: "Packing", icon: Luggage },
  { id: "meeting", label: "Meeting", icon: Users },
  { id: "recipe", label: "Recipe", icon: ChefHat },
  { id: "journal", label: "Journal", icon: NotebookPen },
  { id: "reading", label: "Reading", icon: BookOpen },
];

function NewNoteButton({ className, startNote }: { className: string; startNote: (mode: NoteMode) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label="New note" aria-expanded={open} onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
      </button>
      {open ? (
        <Modal title="New note" onClose={() => setOpen(false)}>
          <div className="space-y-1">
            {CREATE_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="menu-row"
                onClick={() => {
                  setOpen(false);
                  startNote(item.id);
                }}
              >
                <item.icon className="size-5" aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
        </Modal>
      ) : null}
    </>
  );
}

export function NoteBoard() {
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const query = useFieldbook((state) => state.query);
  const tag = useFieldbook((state) => state.tag);
  const kinds = useFieldbook((state) => state.kinds);
  const setQuery = useFieldbook((state) => state.setQuery);
  const setTag = useFieldbook((state) => state.setTag);
  const setKinds = useFieldbook((state) => state.setKinds);
  const focusSearch = useFieldbook((state) => state.focusSearch);
  const { opening, startNote } = useStartNote();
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

  if (opening) return <div className="min-h-dvh bg-sheet" aria-busy="true" />;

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
            suppressHydrationWarning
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
                <div onClick={() => setMenu(false)}>
                  <ThemeRow className="flex min-h-12 w-full items-center gap-2 px-4 text-left hover:bg-sunken" />
                </div>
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

      <div className="fab flex items-center gap-2">
        <CaptureButton />
        <NewNoteButton className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-fg shadow-float" startNote={startNote} />
      </div>
    </div>
  );
}

export function NoteRail() {
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const query = useFieldbook((state) => state.query);
  const setQuery = useFieldbook((state) => state.setQuery);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const { startNote } = useStartNote();
  const openId = path.startsWith("/note/") ? decodeURIComponent(path.slice("/note/".length)) : "";

  const visible = useMemo(() => {
    const matched = filterNotes(notes, attachments, { query, tag: null, kinds: [] });
    const rows = query.trim() ? matched : matched.filter((note) => !note.inbox);
    return sortHome(rows, query);
  }, [notes, attachments, query]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 px-4 pt-6">
        <h1 className="text-2xl font-bold tracking-tight">Notes</h1>
        <ThemeSwitch className="ml-auto grid size-10 place-items-center rounded-full text-ink hover:bg-sunken" />
      </div>
      <div className="px-4 pt-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            className="h-10 w-full rounded-full bg-sunken pr-3 pl-9 text-sm text-ink outline-none placeholder:text-muted"
            type="search"
            placeholder="Search notes"
            aria-label="Search notes"
            value={query}
            suppressHydrationWarning
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      <button type="button" className="mx-4 mt-3 min-h-11 rounded-xl bg-paper px-4 text-left text-muted" onClick={() => startNote()}>
        Take a note…
      </button>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-2">
        {visible.length ? (
          visible.map((note) => {
            const title = cardTitle(note);
            return (
              <div key={note.id} className={`flex items-center rounded-lg pr-1 ${openId === note.id ? "bg-sunken" : "hover:bg-sunken"}`}>
                <Link
                  to="/note/$noteId"
                  params={{ noteId: note.id }}
                  className="min-w-0 flex-1 px-3 py-2.5"
                  aria-current={openId === note.id ? "page" : undefined}
                >
                  <p className="truncate font-medium">{title}</p>
                  <p className="truncate text-sm text-muted">{cardMeta(note)}</p>
                </Link>
                <DeleteNote id={note.id} title={title} />
              </div>
            );
          })
        ) : (
          <p className="px-3 py-6 text-sm text-muted">{query.trim() ? "No matching notes." : "No notes"}</p>
        )}
      </div>
      <div className="flex items-center justify-end gap-2 px-4 py-4">
        <CaptureButton />
        <NewNoteButton className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-fg shadow-float" startNote={startNote} />
      </div>
    </div>
  );
}
