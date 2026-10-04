import { Link } from "@tanstack/react-router";
import { ArrowLeft, Bold, CalendarPlus, Copy, Download, List, ListOrdered, MoreVertical, Pin, Trash2, Type, Undo2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { AttachmentList } from "@/components/fieldbook/attachments";
import { BodyEditor, type BodyEditorHandle } from "@/components/fieldbook/body-editor";
import { ConflictCards } from "@/components/fieldbook/conflicts";
import { FieldHistory } from "@/components/fieldbook/history";
import { ListMode, MeetingMode, ReadingMode, RecipeMode } from "@/components/fieldbook/mode-editor";
import { Button, Modal, iconBtn } from "@/components/fieldbook/ui";
import { foldChecklist, formatToday, shareText } from "@/fieldbook/format";
import { GROCERY_CHIPS, GROCERY_SECTIONS, GROCERY_UNITS, MOODS, PACK_CHIPS, PACK_SECTIONS, noteMode } from "@/fieldbook/modes";
import { attachmentsFor, locateHit } from "@/fieldbook/search";
import { useFieldbook } from "@/fieldbook/store";
import { saveBlob } from "@/fieldbook/save-file";
import { bumpField, type ChecklistItem, type Note } from "@/fieldbook/types";

function applyDraft(row: Note, now: number, nextTitle: string, nextBody: string) {
  row.title = bumpField(row.title, nextTitle, now);
  row.body = bumpField(row.body, nextBody, now);
  if (row.inbox && nextTitle.trim()) row.inbox = false;
}

export function Editor({ noteId }: { noteId: string }) {
  const ready = useFieldbook((state) => state.ready);
  const slice = useFieldbook(
    useShallow((state) => {
      const note = state.notes.find((item) => item.id === noteId);
      if (!note) return null;
      return {
        pinned: note.pinned.value,
        deletedAt: note.deletedAt.value,
        tag: note.tag.value,
        createdAt: note.createdAt,
        checklistRev: note.checklist.rev,
        title: note.title.value,
        mode: noteMode(note),
      };
    }),
  );
  const tagOptions = useFieldbook((state) =>
    state.notes
      .filter((note) => note.deletedAt.value == null && note.tag.value)
      .map((note) => note.tag.value)
      .filter((tag, index, all) => all.indexOf(tag) === index)
      .sort()
      .join("\0"),
  );
  const patchNote = useFieldbook((state) => state.patchNote);
  const touchOpened = useFieldbook((state) => state.touchOpened);
  const setOpenNoteId = useFieldbook((state) => state.setOpenNoteId);
  const softDelete = useFieldbook((state) => state.softDelete);
  const restore = useFieldbook((state) => state.restore);
  const bodyFocusId = useFieldbook((state) => state.bodyFocusId);
  const clearBodyFocus = useFieldbook((state) => state.clearBodyFocus);
  const setBanner = useFieldbook((state) => state.setBanner);
  const query = useFieldbook((state) => state.query);

  const initial = useFieldbook.getState().notes.find((item) => item.id === noteId);
  const [title, setTitle] = useState(initial?.title.value ?? "");
  const [seed, setSeed] = useState(() => foldChecklist(initial?.body.value ?? "", initial?.checklist.value ?? []));
  const [epoch, setEpoch] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const seenId = useRef(noteId);
  const bodyEditor = useRef<BodyEditorHandle>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const titleCommitted = useRef(initial?.title.value ?? "");
  const bodyCommitted = useRef(seed);
  const titleDraft = useRef(title);
  const bodyDraft = useRef(seed);
  const chain = useRef(Promise.resolve());
  const undoStack = useRef<{ title: string; body: string; checklist: ChecklistItem[] }[]>([]);
  const burst = useRef<{ title: string; body: string; checklist: ChecklistItem[] } | null>(null);
  const idle = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const applying = useRef(false);
  const jumped = useRef("");
  const edited = useRef(false);
  titleDraft.current = title;

  if (seenId.current !== noteId) {
    const next = useFieldbook.getState().notes.find((item) => item.id === noteId);
    const nextSeed = foldChecklist(next?.body.value ?? "", next?.checklist.value ?? []);
    seenId.current = noteId;
    edited.current = false;
    titleDraft.current = next?.title.value ?? "";
    titleCommitted.current = titleDraft.current;
    bodyDraft.current = nextSeed;
    bodyCommitted.current = nextSeed;
    setTitle(titleDraft.current);
    setSeed(nextSeed);
    setEpoch((value) => value + 1);
    undoStack.current = [];
    setCanUndo(false);
  }

  function snap() {
    const list = useFieldbook.getState().notes.find((item) => item.id === noteId)?.checklist.value ?? [];
    return { title: titleDraft.current, body: bodyDraft.current, checklist: structuredClone(list) };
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

  const flushSave = useCallback(() => {
    const nextTitle = titleDraft.current;
    const nextBody = bodyDraft.current;
    if (nextTitle === titleCommitted.current && nextBody === bodyCommitted.current) return;
    titleCommitted.current = nextTitle;
    bodyCommitted.current = nextBody;
    chain.current = chain.current.then(async () => {
      await useFieldbook.getState().patchNote(noteId, (row, now) => {
        applyDraft(row, now, nextTitle, nextBody);
      });
    });
  }, [noteId]);

  function queueSave() {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flushSave, 450);
  }

  function undo() {
    flushBurst();
    const prev = undoStack.current.pop();
    setCanUndo(undoStack.current.length > 0);
    if (!prev) return;
    applying.current = true;
    const currentList = useFieldbook.getState().notes.find((item) => item.id === noteId)?.checklist.value ?? [];
    setTitle(prev.title);
    titleDraft.current = prev.title;
    bodyDraft.current = prev.body;
    setSeed(prev.body);
    setEpoch((value) => value + 1);
    if (JSON.stringify(prev.checklist) !== JSON.stringify(currentList)) {
      void patchNote(noteId, (row, now) => {
        row.checklist = bumpField(row.checklist, prev.checklist, now);
      });
    }
    queueSave();
    window.setTimeout(() => {
      applying.current = false;
    }, 0);
  }

  function onBody(next: string, checkpoint = false) {
    edited.current = true;
    if (checkpoint) pushUndo();
    else markChange();
    bodyDraft.current = next;
    queueSave();
  }

  useLayoutEffect(() => {
    const note = useFieldbook.getState().notes.find((item) => item.id === noteId);
    if (!note) return;
    if (ready && !edited.current) {
      const next = foldChecklist(note.body.value, note.checklist.value);
      if (next !== bodyDraft.current || note.title.value !== titleDraft.current) {
        titleDraft.current = note.title.value;
        titleCommitted.current = note.title.value;
        bodyDraft.current = next;
        bodyCommitted.current = next;
        setTitle(note.title.value);
        setSeed(next);
        setEpoch((value) => value + 1);
      }
    }
    if (!note.checklist.value.length) return;
    const folded = foldChecklist(bodyDraft.current, note.checklist.value);
    if (folded !== bodyDraft.current) {
      bodyDraft.current = folded;
      setSeed(folded);
      setEpoch((value) => value + 1);
    }
    void patchNote(noteId, (row, now) => {
      if (row.body.value !== bodyDraft.current) row.body = bumpField(row.body, bodyDraft.current, now);
      if (row.checklist.value.length) row.checklist = bumpField(row.checklist, [], now);
    });
  }, [ready, noteId, slice?.checklistRev, patchNote]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (!typing) return;
      if (!undoStack.current.length && !burst.current) return;
      event.preventDefault();
      undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noteId, patchNote]);

  useLayoutEffect(() => {
    if (bodyFocusId !== noteId || !ready) return;
    if (!bodyEditor.current) return;
    bodyEditor.current.focus();
    clearBodyFocus();
  }, [bodyFocusId, noteId, clearBodyFocus, epoch, ready]);

  useEffect(() => {
    const key = `${noteId}\n${query.trim().toLowerCase()}`;
    if (!query.trim() || jumped.current === key) return;
    const state = useFieldbook.getState();
    const note = state.notes.find((item) => item.id === noteId);
    if (!note) return;
    const rows = attachmentsFor(state.attachments, noteId);
    const live = { ...note, body: { ...note.body, value: bodyDraft.current } };
    const hit = locateHit(live, rows, query);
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
      bodyEditor.current?.selectBodyRange(hit.start, hit.end);
      return;
    }
    if (hit.kind === "attachment") {
      window.setTimeout(() => {
        document.getElementById(`att-${hit.id}`)?.scrollIntoView({ block: "center" });
      }, 50);
    }
  }, [noteId, query, epoch]);

  useEffect(() => {
    setOpenNoteId(noteId);
    void touchOpened(noteId);
    return () => {
      setOpenNoteId(null);
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      flushSave();
    };
  }, [noteId, setOpenNoteId, touchOpened, flushSave]);

  useEffect(() => {
    if (!slice || applying.current) return;
    if (slice.title !== titleCommitted.current && slice.title !== titleDraft.current) {
      titleCommitted.current = slice.title;
      titleDraft.current = slice.title;
      setTitle(slice.title);
    }
  }, [slice]);

  function downloadThis() {
    const note = useFieldbook.getState().notes.find((item) => item.id === noteId);
    const rows = attachmentsFor(useFieldbook.getState().attachments, noteId);
    if (!note) return;
    const text = shareText(titleDraft.current, bodyDraft.current, note, rows);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const safe = (titleDraft.current.trim() || "note").replace(/[^\w\s-]+/g, "").trim().slice(0, 60) || "note";
    void saveBlob(blob, `${safe}.txt`).then((onPhone) => {
      if (onPhone) useFieldbook.getState().setBanner(`Saved ${safe}.txt in Downloads.`);
    });
  }

  if (!ready) return <article className="min-h-dvh bg-sheet" />;

  if (!slice) {
    return (
      <div className="px-5 py-10">
        <p className="text-2xl">That note is gone.</p>
        <Link to="/" className="mt-4 inline-flex min-h-12 items-center font-medium">
          Back to notes
        </Link>
      </div>
    );
  }

  const tags = tagOptions ? tagOptions.split("\0") : [];

  return (
    <article className="flex min-h-dvh w-full flex-col bg-sheet">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-2 sm:px-8 lg:max-w-3xl">
        <header className="sticky top-0 z-20 flex items-center gap-2 bg-sheet py-1">
          <Link to="/" aria-label="Back" className={iconBtn}>
            <ArrowLeft />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className={slice.pinned ? "note-round bg-accent text-accent-fg" : "note-round"}
              aria-label={slice.pinned ? "Unpin" : "Pin"}
              aria-pressed={slice.pinned}
              onClick={() =>
                void patchNote(noteId, (row, now) => {
                  row.pinned = bumpField(row.pinned, !row.pinned.value, now);
                })
              }
            >
              <Pin className={slice.pinned ? "size-5 fill-current" : "size-5"} />
            </button>
            <button type="button" className="note-round" aria-label="Undo" disabled={!canUndo} onClick={undo}>
              <Undo2 className="size-5" />
            </button>
            <button
              type="button"
              className="note-round"
              aria-label="Copy note"
              onClick={() => {
                const note = useFieldbook.getState().notes.find((item) => item.id === noteId);
                const rows = attachmentsFor(useFieldbook.getState().attachments, noteId);
                if (!note) return;
                const text = shareText(titleDraft.current, bodyDraft.current, note, rows);
                void navigator.clipboard.writeText(text).then(
                  () => setBanner("Copied this note."),
                  () => setBanner("Could not copy. Select the text instead."),
                );
              }}
            >
              <Copy className="size-5" />
            </button>
            <button type="button" className="note-round" aria-label="Download note" onClick={downloadThis}>
              <Download className="size-5" />
            </button>
          </div>
        </header>

        {slice.deletedAt ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-paper p-3">
            <p>This note is in recently deleted.</p>
            <Button variant="primary" onClick={() => void restore(noteId)}>
              Restore
            </Button>
          </div>
        ) : null}

        <div className="mt-2">
          <ConflictCards noteId={noteId} />
        </div>

        <input
          ref={titleRef}
          className="mt-2 w-full bg-transparent text-3xl font-semibold tracking-tight text-ink outline-none placeholder:text-muted"
          value={title}
          aria-label="Title"
          placeholder={slice.mode === "reading" ? "Book or article" : slice.mode === "recipe" ? "Recipe" : slice.mode === "meeting" ? "Meeting" : slice.mode === "journal" ? "Today" : slice.mode === "note" ? "Title" : "List name"}
          onChange={(event) => {
            edited.current = true;
            markChange();
            titleDraft.current = event.target.value;
            setTitle(event.target.value);
            queueSave();
          }}
        />

        {slice.mode === "journal" ? (
          <div className="mt-3 flex gap-2">
            {MOODS.map((mood) => (
              <button
                key={mood}
                type="button"
                aria-pressed={slice.tag === mood}
                className={`min-h-9 rounded-full px-3 text-sm ${slice.tag === mood ? "bg-accent text-accent-fg" : "bg-sunken text-ink"}`}
                onClick={() =>
                  void patchNote(noteId, (row, now) => {
                    row.tag = bumpField(row.tag, slice.tag === mood ? "" : mood, now);
                  })
                }
              >
                {mood}
              </button>
            ))}
          </div>
        ) : null}

        {slice.mode === "groceries" || slice.mode === "packing" ? (
          <ListMode
            key={`${noteId}:${epoch}`}
            seed={seed}
            sections={slice.mode === "packing" ? PACK_SECTIONS : GROCERY_SECTIONS}
            suggestions={slice.mode === "packing" ? PACK_CHIPS : GROCERY_CHIPS}
            units={slice.mode === "groceries" ? GROCERY_UNITS : undefined}
            onChange={onBody}
          />
        ) : slice.mode === "meeting" ? (
          <MeetingMode key={`${noteId}:${epoch}`} seed={seed} onChange={onBody} />
        ) : slice.mode === "recipe" ? (
          <RecipeMode key={`${noteId}:${epoch}`} seed={seed} onChange={onBody} />
        ) : slice.mode === "reading" ? (
          <ReadingMode key={`${noteId}:${epoch}`} seed={seed} onChange={onBody} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <BodyEditor key={`${noteId}:${epoch}`} ref={bodyEditor} seed={seed} onChange={onBody} />
          </div>
        )}
        <AttachmentList
          noteId={noteId}
          format={
            slice.mode === "note" || slice.mode === "journal" ? (
            <button type="button" className="note-round" aria-label="Format" aria-expanded={formatOpen} onClick={() => setFormatOpen(true)}>
              <Type className="size-5" aria-hidden="true" />
            </button>
            ) : undefined
          }
          more={
            <button type="button" className="note-round" aria-label="More" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
              <MoreVertical className="size-5" aria-hidden="true" />
            </button>
          }
        />

        {formatOpen ? (
          <Modal title="Format" onClose={() => setFormatOpen(false)}>
            <div className="space-y-1">
              {(
                [
                  ["Body", "p", "text-base font-normal"],
                  ["Heading 1", "h1", "text-2xl font-semibold"],
                  ["Heading 2", "h2", "text-xl font-semibold"],
                  ["Heading 3", "h3", "text-lg font-semibold"],
                ] as const
              ).map(([label, kind, type]) => (
                <button
                  key={kind}
                  type="button"
                  className={`menu-row ${type}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (kind === "p") bodyEditor.current?.paragraph();
                    else if (kind === "h1") bodyEditor.current?.heading(1);
                    else if (kind === "h2") bodyEditor.current?.heading(2);
                    else bodyEditor.current?.heading(3);
                    setFormatOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="menu-row justify-center" onMouseDown={(event) => event.preventDefault()} onClick={() => { bodyEditor.current?.bold(); setFormatOpen(false); }}>
                <Bold className="size-5" aria-hidden="true" /> Bold
              </button>
              <button type="button" className="menu-row justify-center" onMouseDown={(event) => event.preventDefault()} onClick={() => { bodyEditor.current?.bullets(); setFormatOpen(false); }}>
                <List className="size-5" aria-hidden="true" /> Bullets
              </button>
              <button type="button" className="menu-row justify-center" onMouseDown={(event) => event.preventDefault()} onClick={() => { bodyEditor.current?.numbers(); setFormatOpen(false); }}>
                <ListOrdered className="size-5" aria-hidden="true" /> Numbers
              </button>
              <button type="button" className="menu-row justify-center" onMouseDown={(event) => event.preventDefault()} onClick={() => { bodyEditor.current?.insertText(formatToday()); setFormatOpen(false); }}>
                <CalendarPlus className="size-5" aria-hidden="true" /> Date
              </button>
            </div>
          </Modal>
        ) : null}

        {moreOpen ? (
          <Modal title="Note" onClose={() => setMoreOpen(false)}>
            <div className="flex items-center gap-3">
              <label className="text-sm text-muted" htmlFor="note-tag">
                Tag
              </label>
              <input
                id="note-tag"
                className="min-h-11 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
                list="fieldbook-tags"
                value={slice.tag}
                placeholder="None"
                onChange={(event) => {
                  const value = event.target.value.replace(/\s+/g, " ").slice(0, 40);
                  void patchNote(noteId, (row, now) => {
                    row.tag = bumpField(row.tag, value, now);
                    if (value.trim()) row.inbox = false;
                  });
                }}
              />
              <datalist id="fieldbook-tags">
                {tags.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            <p className="mt-2 text-sm text-muted tabular-nums">Created {new Date(slice.createdAt).toLocaleDateString()}</p>
            <button
              type="button"
              className="menu-row mt-3"
              onClick={() => {
                downloadThis();
                setMoreOpen(false);
              }}
            >
              <Download className="size-5" aria-hidden="true" /> Download .txt
            </button>
            <button
              type="button"
              className="menu-row mt-3 text-danger"
              onClick={() => {
                setMoreOpen(false);
                setConfirmDelete(true);
              }}
            >
              <Trash2 className="size-5" aria-hidden="true" /> Delete note
            </button>
            <div className="mt-4 border-t border-line pt-4">
              <FieldHistory noteId={noteId} />
            </div>
          </Modal>
        ) : null}

        {confirmDelete ? (
          <Modal title="Delete this note?" onClose={() => setConfirmDelete(false)}>
            <p className="text-pretty">It stays in recently deleted for 30 days. {title.trim() || "Untitled"}</p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  void softDelete([noteId]);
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
