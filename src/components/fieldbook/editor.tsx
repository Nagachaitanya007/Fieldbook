import { Link } from "@tanstack/react-router";
import { ArrowLeft, Bold, CalendarPlus, Check, ChevronRight, Copy, Heading, List, Trash2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AttachmentList } from "@/components/fieldbook/attachments";
import { ConflictCards } from "@/components/fieldbook/conflicts";
import { FieldHistory } from "@/components/fieldbook/history";
import { Button, Modal, iconBtn } from "@/components/fieldbook/ui";
import { displayTitle, formatToday, insertAt, shareText, toggleHeading, toggleList, wrapSelection } from "@/fieldbook/format";
import { attachmentsFor, locateHit, tagCounts } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField, type ChecklistItem, type Note } from "@/fieldbook/types";

function applyDraft(row: Note, now: number, nextTitle: string, nextBody: string) {
  row.title = bumpField(row.title, nextTitle, now);
  row.body = bumpField(row.body, nextBody, now);
  if (row.inbox && nextTitle.trim()) row.inbox = false;
}

export function Editor({ noteId }: { noteId: string }) {
  const notes = useFieldbook((state) => state.notes);
  const attachments = useFieldbook((state) => state.attachments);
  const patchNote = useFieldbook((state) => state.patchNote);
  const touchOpened = useFieldbook((state) => state.touchOpened);
  const setOpenNoteId = useFieldbook((state) => state.setOpenNoteId);
  const softDelete = useFieldbook((state) => state.softDelete);
  const restore = useFieldbook((state) => state.restore);
  const bodyFocusId = useFieldbook((state) => state.bodyFocusId);
  const clearBodyFocus = useFieldbook((state) => state.clearBodyFocus);
  const setBanner = useFieldbook((state) => state.setBanner);
  const query = useFieldbook((state) => state.query);
  const note = notes.find((item) => item.id === noteId);
  const rows = useMemo(() => (note ? attachmentsFor(attachments, note.id) : []), [attachments, note]);
  const tags = tagCounts(notes);

  const [title, setTitle] = useState(note?.title.value ?? "");
  const [body, setBody] = useState(note?.body.value ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [hitId, setHitId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const titleCommitted = useRef(note?.title.value ?? "");
  const bodyCommitted = useRef(note?.body.value ?? "");
  const titleDraft = useRef(title);
  const bodyDraft = useRef(body);
  const chain = useRef(Promise.resolve());
  const undoStack = useRef<{ title: string; body: string; checklist: ChecklistItem[] }[]>([]);
  const burst = useRef<{ title: string; body: string; checklist: ChecklistItem[] } | null>(null);
  const idle = useRef<number | null>(null);
  const applying = useRef(false);
  const jumped = useRef("");
  const checklistRef = useRef<ChecklistItem[]>(note?.checklist.value ?? []);
  titleDraft.current = title;
  bodyDraft.current = body;
  checklistRef.current = note?.checklist.value ?? checklistRef.current;

  function snap() {
    return {
      title: titleDraft.current,
      body: bodyDraft.current,
      checklist: structuredClone(checklistRef.current),
    };
  }

  function sameSnap(
    left: { title: string; body: string; checklist: ChecklistItem[] },
    right: { title: string; body: string; checklist: ChecklistItem[] },
  ) {
    return left.title === right.title && left.body === right.body && JSON.stringify(left.checklist) === JSON.stringify(right.checklist);
  }

  function flushBurst() {
    if (idle.current) window.clearTimeout(idle.current);
    idle.current = null;
    const start = burst.current;
    burst.current = null;
    if (!start) return;
    const now = snap();
    if (sameSnap(start, now)) return;
    undoStack.current.push(start);
    if (undoStack.current.length > 40) undoStack.current.shift();
    setCanUndo(true);
  }

  function markChange() {
    if (applying.current) return;
    if (!burst.current) burst.current = snap();
    if (idle.current) window.clearTimeout(idle.current);
    idle.current = window.setTimeout(flushBurst, 700);
  }

  function pushUndo() {
    flushBurst();
    undoStack.current.push(snap());
    if (undoStack.current.length > 40) undoStack.current.shift();
    setCanUndo(true);
  }

  function undo() {
    flushBurst();
    const prev = undoStack.current.pop();
    setCanUndo(undoStack.current.length > 0);
    if (!prev) return;
    applying.current = true;
    setTitle(prev.title);
    setBody(prev.body);
    if (JSON.stringify(prev.checklist) !== JSON.stringify(checklistRef.current)) {
      void patchNote(noteId, (row, now) => {
        row.checklist = bumpField(row.checklist, prev.checklist, now);
      });
    }
    window.setTimeout(() => {
      applying.current = false;
    }, 0);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.tagName !== "INPUT" && target.tagName !== "TEXTAREA") return;
      if (!undoStack.current.length && !burst.current) return;
      event.preventDefault();
      undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noteId, patchNote]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
  }, [body, noteId]);

  useEffect(() => {
    if (bodyFocusId !== noteId) return;
    bodyRef.current?.focus();
    clearBodyFocus();
  }, [bodyFocusId, noteId, clearBodyFocus]);

  useEffect(() => {
    if (!note || bodyFocusId === noteId) return;
    const key = `${noteId}\n${query.trim().toLowerCase()}`;
    if (!query.trim() || jumped.current === key) return;
    const hit = locateHit(note, rows, query);
    if (!hit) return;
    jumped.current = key;
    if (hit.kind === "title") {
      const el = titleRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(hit.start, hit.end);
      el.scrollIntoView({ block: "center" });
      return;
    }
    if (hit.kind === "body") {
      const el = bodyRef.current;
      if (!el) {
        jumped.current = "";
        return;
      }
      el.focus();
      el.setSelectionRange(hit.start, hit.end);
      const style = getComputedStyle(el);
      const line = Number.parseFloat(style.lineHeight) || 28;
      const lines = el.value.slice(0, hit.start).split("\n").length;
      const top = el.getBoundingClientRect().top + window.scrollY + (lines - 1) * line - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      return;
    }
    if (hit.kind === "checklist") {
      setChecklistOpen(true);
      window.setTimeout(() => {
        document.getElementById(`check-${hit.itemId}`)?.scrollIntoView({ block: "center" });
      }, 50);
      return;
    }
    setHitId(hit.id);
    window.setTimeout(() => {
      document.getElementById(`att-${hit.id}`)?.scrollIntoView({ block: "center" });
    }, 50);
  }, [noteId, query, bodyFocusId, note, rows]);

  useEffect(() => {
    setOpenNoteId(noteId);
    void touchOpened(noteId);
    return () => {
      setOpenNoteId(null);
      const pendingTitle = titleDraft.current;
      const pendingBody = bodyDraft.current;
      if (pendingTitle === titleCommitted.current && pendingBody === bodyCommitted.current) return;
      void useFieldbook.getState().patchNote(noteId, (row, now) => {
        applyDraft(row, now, pendingTitle, pendingBody);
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
          applyDraft(row, now, nextTitle, nextBody);
        });
      });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [title, body, noteId]);

  if (!note) {
    return (
      <div className="px-5 py-10">
        <p className="text-2xl">That note is gone.</p>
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

  const checklist = note.checklist.value;
  const doneCount = checklist.filter((item) => item.done).length;

  return (
    <article className="editor-pad min-h-dvh w-full bg-sheet">
      <div className="mx-auto w-full max-w-2xl px-4 pt-2 sm:px-8">
      <header className="flex items-center gap-1">
        <Link to="/" aria-label="Back" className={iconBtn}>
          <ArrowLeft />
        </Link>
        <button
          type="button"
          className="ml-auto inline-flex min-h-11 items-center px-2 text-sm font-medium text-muted"
          aria-pressed={note.pinned.value}
          onClick={() =>
            void patchNote(note.id, (row, now) => {
              row.pinned = bumpField(row.pinned, !row.pinned.value, now);
            })
          }
        >
          {note.pinned.value ? "Pinned" : "Pin"}
        </button>
        <button
          type="button"
          className={iconBtn}
          aria-label="Copy note"
          onClick={() => {
            const text = shareText(title, body, note, rows);
            void navigator.clipboard.writeText(text).then(
              () => setBanner("Copied this note."),
              () => setBanner("Could not copy. Select the text instead."),
            );
          }}
        >
          <Copy />
        </button>
        <button type="button" className={`${iconBtn} disabled:opacity-40`} aria-label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 />
        </button>
        <button type="button" className={iconBtn} aria-label="Delete note" onClick={() => setConfirmDelete(true)}>
          <Trash2 />
        </button>
      </header>

      {note.deletedAt.value ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-paper p-3">
          <p>This note is in recently deleted.</p>
          <Button variant="primary" onClick={() => void restore(note.id)}>
            Restore
          </Button>
        </div>
      ) : null}

      <div className="mt-2">
        <ConflictCards noteId={note.id} />
      </div>

      <input
        ref={titleRef}
        className="mt-4 w-full bg-transparent text-3xl font-semibold tracking-tight text-ink outline-none placeholder:text-muted"
        value={title}
        aria-label="Title"
        placeholder="Title"
        onChange={(event) => {
          markChange();
          setTitle(event.target.value);
        }}
      />

      <textarea
        ref={bodyRef}
        className="mt-3 min-h-32 w-full resize-none bg-transparent text-lg leading-relaxed text-ink outline-none placeholder:text-muted"
        value={body}
        aria-label="Body"
        placeholder="Note"
        onChange={(event) => {
          markChange();
          setBody(event.target.value);
        }}
      />

      <details className="group mt-8" open={checklistOpen} onToggle={(event) => setChecklistOpen(event.currentTarget.open)}>
        <summary className="flex min-h-12 list-none items-center gap-2 text-sm font-medium text-muted [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-4 transition-transform duration-150 group-open:rotate-90" aria-hidden="true" />
          Checklist
          {checklist.length ? (
            <span className="tabular-nums font-normal">
              {doneCount}/{checklist.length}
            </span>
          ) : null}
        </summary>
        <ul className="mt-2 space-y-2">
          {checklist.map((item) => (
            <li key={item.id} id={`check-${item.id}`} className="flex items-center gap-2">
              <button
                type="button"
                className={iconBtn}
                aria-pressed={item.done}
                aria-label={item.done ? "Mark not done" : "Mark done"}
                onClick={() => {
                  markChange();
                  void patchNote(note.id, (row, now) => {
                    row.checklist = bumpField(
                      row.checklist,
                      row.checklist.value.map((entry) => (entry.id === item.id ? { ...entry, done: !entry.done } : entry)),
                      now,
                    );
                  });
                }}
              >
                <span className={`grid size-5 place-items-center rounded-sm border border-ink ${item.done ? "bg-accent text-accent-fg" : ""}`}>
                  {item.done ? <Check className="size-3.5" /> : null}
                </span>
              </button>
              <input
                className={`min-h-12 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted ${item.done ? "text-muted line-through" : ""}`}
                value={item.text}
                aria-label="Checklist item"
                placeholder="Item"
                onChange={(event) => {
                  markChange();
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
                onClick={() => {
                  markChange();
                  void patchNote(note.id, (row, now) => {
                    row.checklist = bumpField(
                      row.checklist,
                      row.checklist.value.filter((entry) => entry.id !== item.id),
                      now,
                    );
                  });
                }}
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
        <Button
          className="mt-3"
          onClick={() => {
            markChange();
            void patchNote(note.id, (row, now) => {
              row.checklist = bumpField(row.checklist, [...row.checklist.value, { id: crypto.randomUUID(), text: "", done: false }], now);
            });
          }}
        >
          Add item
        </Button>
      </details>

      <FieldHistory note={note} />

      <AttachmentList
        noteId={note.id}
        rows={rows}
        markId={hitId}
        extra={
          <>
            <button
              type="button"
              className={iconBtn}
              aria-label="Bold"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                pushUndo();
                const wrapped = wrapSelection(body, el.selectionStart, el.selectionEnd);
                applyBody(wrapped.next, wrapped.from, wrapped.to);
              }}
            >
              <Bold />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label="Heading"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                pushUndo();
                const headed = toggleHeading(body, el.selectionStart, el.selectionEnd);
                applyBody(headed.next, headed.from, headed.to);
              }}
            >
              <Heading />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label="List"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                pushUndo();
                const listed = toggleList(body, el.selectionStart, el.selectionEnd);
                applyBody(listed.next, listed.from, listed.to);
              }}
            >
              <List />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label="Insert today's date"
              onClick={() => {
                const el = bodyRef.current;
                pushUndo();
                if (!el) {
                  const next = body.trim() ? `${body.trimEnd()}\n${formatToday()}` : formatToday();
                  setBody(next);
                  return;
                }
                const at = el.selectionEnd ?? body.length;
                const needsSpace = at > 0 && body[at - 1] !== "\n" && body[at - 1] !== " ";
                const inserted = insertAt(body, at, at, `${needsSpace ? " " : ""}${formatToday()}`);
                applyBody(inserted.next, inserted.from, inserted.to);
              }}
            >
              <CalendarPlus />
            </button>
          </>
        }
      />

      <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-4">
        <label className="text-sm text-muted" htmlFor="note-tag">
          Tag
        </label>
        <input
          id="note-tag"
          className="min-h-12 min-w-32 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
          list="fieldbook-tags"
          value={note.tag.value}
          placeholder="None"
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
        <p className="text-sm text-muted tabular-nums">Created {new Date(note.createdAt).toLocaleDateString()}</p>
      </div>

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
      </div>
    </article>
  );
}
