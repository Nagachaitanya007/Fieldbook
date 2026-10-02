import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, Bold, Check, List, Pin, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AttachmentList } from "@/components/fieldbook/attachments";
import { ConflictCards } from "@/components/fieldbook/conflicts";
import { Button, Modal, fieldClass, iconBtn } from "@/components/fieldbook/ui";
import { RichText, displayTitle, toggleList, wrapSelection } from "@/fieldbook/format";
import { attachmentsFor, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField } from "@/fieldbook/types";

export function Editor({ noteId }: { noteId: string }) {
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const patchNote = useFieldbook((state) => state.patchNote);
  const touchOpened = useFieldbook((state) => state.touchOpened);
  const setOpenNoteId = useFieldbook((state) => state.setOpenNoteId);
  const softDelete = useFieldbook((state) => state.softDelete);
  const restore = useFieldbook((state) => state.restore);
  const clearInbox = useFieldbook((state) => state.clearInbox);
  const note = notes.find((item) => item.id === noteId);
  const rows = useMemo(() => (note ? attachmentsFor(attachments, note.id) : []), [attachments, note]);
  const tags = tagCounts(notes);

  const [title, setTitle] = useState(note?.title.value ?? "");
  const [body, setBody] = useState(note?.body.value ?? "");
  const [mode, setMode] = useState<"write" | "read">(note?.body.value ? "read" : "write");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const titleCommitted = useRef(note?.title.value ?? "");
  const bodyCommitted = useRef(note?.body.value ?? "");
  const titleDraft = useRef(title);
  const bodyDraft = useRef(body);
  const chain = useRef(Promise.resolve());
  titleDraft.current = title;
  bodyDraft.current = body;

  useEffect(() => {
    setOpenNoteId(noteId);
    void touchOpened(noteId);
    return () => {
      setOpenNoteId(null);
      const pendingTitle = titleDraft.current;
      const pendingBody = bodyDraft.current;
      if (pendingTitle === titleCommitted.current && pendingBody === bodyCommitted.current) return;
      void useFieldbook.getState().patchNote(noteId, (row, now) => {
        if (pendingTitle !== titleCommitted.current) row.title = bumpField(row.title, pendingTitle, now);
        if (pendingBody !== bodyCommitted.current) row.body = bumpField(row.body, pendingBody, now);
      });
    };
  }, [noteId, setOpenNoteId, touchOpened]);

  useEffect(() => {
    if (!note) return;
    if (note.title.value !== titleCommitted.current && note.title.value !== titleDraft.current) {
      titleCommitted.current = note.title.value;
      setTitle(note.title.value);
    }
    if (note.body.value !== bodyCommitted.current && note.body.value !== bodyDraft.current) {
      bodyCommitted.current = note.body.value;
      setBody(note.body.value);
    }
  }, [note]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const nextTitle = titleDraft.current;
      const nextBody = bodyDraft.current;
      chain.current = chain.current.then(async () => {
        if (nextTitle === titleCommitted.current && nextBody === bodyCommitted.current) return;
        titleCommitted.current = nextTitle;
        bodyCommitted.current = nextBody;
        await useFieldbook.getState().patchNote(noteId, (row, now) => {
          row.title = bumpField(row.title, nextTitle, now);
          row.body = bumpField(row.body, nextBody, now);
        });
      });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [title, body, noteId]);

  if (!note) {
    return (
      <div className="px-5 py-10">
        <p className="font-serif text-3xl">That note is gone.</p>
        <Link to="/" className="mt-4 inline-flex min-h-12 items-center font-medium">
          Back to search
        </Link>
      </div>
    );
  }

  function applyBody(next: string, from: number, to: number) {
    setBody(next);
    requestAnimationFrame(() => {
      const el = bodyRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(from, to);
    });
  }

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-4 lg:px-8 lg:py-8">
      <header className="flex items-center gap-1">
        <Link to="/" aria-label="Back" className={`${iconBtn} xl:hidden`}>
          <ArrowLeft />
        </Link>
        <button
          type="button"
          className={iconBtn}
          aria-pressed={note.pinned.value}
          aria-label={note.pinned.value ? "Unpin" : "Pin"}
          onClick={() =>
            void patchNote(note.id, (row, now) => {
              row.pinned = bumpField(row.pinned, !row.pinned.value, now);
            })
          }
        >
          <Pin className={note.pinned.value ? "fill-current" : ""} />
        </button>
        <span className="ml-auto text-sm text-muted tabular-nums">{formatDistanceToNow(note.updatedAt, { addSuffix: true })}</span>
        <button type="button" className={iconBtn} aria-label="Delete note" onClick={() => setConfirmDelete(true)}>
          <Trash2 />
        </button>
      </header>

      {note.deletedAt.value ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card p-3">
          <p>This note is in recently deleted.</p>
          <Button variant="primary" onClick={() => void restore(note.id)}>
            Restore
          </Button>
        </div>
      ) : null}

      {note.inbox ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card p-3">
          <p>Inbox. File it when it has a place.</p>
          <Button variant="primary" onClick={() => void clearInbox(note.id)}>
            File it
          </Button>
        </div>
      ) : null}

      <div className="mt-4">
        <ConflictCards noteId={note.id} />
      </div>

      <input
        className="mt-4 w-full bg-transparent font-serif text-4xl leading-tight text-balance outline-none placeholder:text-muted"
        value={title}
        aria-label="Title"
        placeholder="Name the fact"
        onChange={(event) => setTitle(event.target.value)}
      />

      <label className="mt-4 block text-sm text-muted" htmlFor="note-tag">
        Tag
      </label>
      <input
        id="note-tag"
        className={`${fieldClass} mt-1 max-w-xs`}
        list="fieldbook-tags"
        value={note.tag.value}
        placeholder="One tag"
        onChange={(event) => {
          const value = event.target.value.replace(/\s+/g, " ").slice(0, 40);
          void patchNote(note.id, (row, now) => {
            row.tag = bumpField(row.tag, value, now);
            if (value.trim()) row.inbox = false;
          });
        }}
      />
      <datalist id="fieldbook-tags">
        {tags.map((item) => (
          <option key={item.tag} value={item.tag} />
        ))}
      </datalist>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button variant={mode === "write" ? "primary" : "quiet"} onClick={() => setMode("write")}>
          Write
        </Button>
        <Button variant={mode === "read" ? "primary" : "quiet"} onClick={() => setMode("read")}>
          Read
        </Button>
        {mode === "write" ? (
          <>
            <button
              type="button"
              className={iconBtn}
              aria-label="Bold"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                const wrapped = wrapSelection(body, el.selectionStart, el.selectionEnd);
                applyBody(wrapped.next, wrapped.from, wrapped.to);
              }}
            >
              <Bold />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label="List"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                const listed = toggleList(body, el.selectionStart, el.selectionEnd);
                applyBody(listed.next, listed.from, listed.to);
              }}
            >
              <List />
            </button>
          </>
        ) : null}
      </div>

      {mode === "write" ? (
        <textarea
          ref={bodyRef}
          className={`${fieldClass} mt-3 min-h-48 py-3 leading-relaxed`}
          value={body}
          aria-label="Body"
          placeholder="The fact. Sizes, what you did, what to ask for next time."
          onChange={(event) => setBody(event.target.value)}
        />
      ) : (
        <button type="button" className="mt-3 w-full rounded-lg border border-line bg-card p-4 text-left" onClick={() => setMode("write")}>
          {body.trim() ? <RichText text={body} /> : <span className="text-muted">Nothing written yet.</span>}
        </button>
      )}

      <section className="mt-8">
        <h2 className="font-serif text-2xl">Checklist</h2>
        <ul className="mt-3 space-y-2">
          {note.checklist.value.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                className={iconBtn}
                aria-pressed={item.done}
                aria-label={item.done ? "Mark not done" : "Mark done"}
                onClick={() =>
                  void patchNote(note.id, (row, now) => {
                    row.checklist = bumpField(
                      row.checklist,
                      row.checklist.value.map((entry) => (entry.id === item.id ? { ...entry, done: !entry.done } : entry)),
                      now,
                    );
                  })
                }
              >
                <span className={`grid size-5 place-items-center rounded-sm border border-ink ${item.done ? "bg-accent text-accent-fg" : ""}`}>
                  {item.done ? <Check className="size-3.5" /> : null}
                </span>
              </button>
              <input
                className={`${fieldClass} min-w-0 flex-1 ${item.done ? "text-muted line-through" : ""}`}
                value={item.text}
                aria-label="Checklist item"
                onChange={(event) => {
                  const text = event.target.value;
                  void patchNote(note.id, (row, now) => {
                    row.checklist = bumpField(
                      row.checklist,
                      row.checklist.value.map((entry) => (entry.id === item.id ? { ...entry, text } : entry)),
                      now,
                    );
                  });
                }}
              />
              <button
                type="button"
                className={iconBtn}
                aria-label="Remove item"
                onClick={() =>
                  void patchNote(note.id, (row, now) => {
                    row.checklist = bumpField(
                      row.checklist,
                      row.checklist.value.filter((entry) => entry.id !== item.id),
                      now,
                    );
                  })
                }
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
        <Button
          className="mt-3"
          onClick={() =>
            void patchNote(note.id, (row, now) => {
              row.checklist = bumpField(row.checklist, [...row.checklist.value, { id: crypto.randomUUID(), text: "", done: false }], now);
            })
          }
        >
          Add item
        </Button>
      </section>

      <AttachmentList noteId={note.id} rows={rows} />

      <p className="mt-8 text-sm text-muted tabular-nums">Created {new Date(note.createdAt).toLocaleString()}</p>

      {confirmDelete ? (
        <Modal title="Delete this note?" onClose={() => setConfirmDelete(false)}>
          <p className="text-pretty">It stays in recently deleted for 30 days. {displayTitle(note)}</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                void softDelete([note.id]);
                setConfirmDelete(false);
              }}
            >
              Delete
            </Button>
            <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
          </div>
        </Modal>
      ) : null}
    </article>
  );
}
