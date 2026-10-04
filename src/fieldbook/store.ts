import { create } from "zustand";
import { db } from "./db";
import { applyRemoteNote, resolveKeepIncoming, resolveKeepLocal } from "./merge";
import { hashPin, pinsMatch, randomSalt, saltFromString, saltToString } from "./media";
import type {
  Attachment,
  AttachmentKind,
  ChecklistItem,
  Conflict,
  FieldSnap,
  KindFilter,
  Note,
  SyncPacket,
} from "./types";
import { TRASH_MS, blankNote, bumpField, valuesEqual, writeField, type NoteMode } from "./types";
import { blobFromZip, exportZip, readZip } from "./zipio";
import { pullAccount, pushAccount } from "./account-sync";

const noteWrites = new Map<string, Promise<void>>();

function writeNote(id: string, task: () => Promise<void>) {
  const prev = noteWrites.get(id) ?? Promise.resolve();
  const next = prev.then(task, task);
  noteWrites.set(id, next);
  return next;
}

type Banner = string | null;

type State = {
  ready: boolean;
  notes: Note[];
  attachments: Attachment[];
  conflicts: Conflict[];
  pinSet: boolean;
  unlocked: boolean;
  deviceId: string;
  query: string;
  tag: string | null;
  kinds: KindFilter[];
  selected: string[];
  openNoteId: string | null;
  banner: Banner;
  focusSearch: number;
  resumed: boolean;
  bodyFocusId: string | null;
  boot: () => Promise<void>;
  setQuery: (query: string) => void;
  setTag: (tag: string | null) => void;
  toggleKind: (kind: KindFilter) => void;
  setKinds: (kinds: KindFilter[]) => void;
  toggleSelected: (id: string) => void;
  clearSelected: () => void;
  setOpenNoteId: (id: string | null) => void;
  setBanner: (banner: Banner) => void;
  requestSearchFocus: () => void;
  markResumed: () => void;
  armBodyFocus: (id: string) => void;
  clearBodyFocus: () => void;
  createNote: (title: string, inbox?: boolean, mode?: NoteMode) => Note;
  patchNote: (id: string, recipe: (note: Note, now: number) => void) => Promise<void>;
  touchOpened: (id: string) => Promise<void>;
  softDelete: (ids: string[]) => Promise<void>;
  restore: (id: string) => Promise<void>;
  purgeOne: (id: string) => Promise<void>;
  renameTag: (from: string, to: string) => Promise<void>;
  bulkTag: (ids: string[], tag: string) => Promise<void>;
  clearInbox: (id: string) => Promise<void>;
  addAttachment: (input: {
    noteId: string;
    kind: AttachmentKind;
    name: string;
    mime: string;
    blob?: Blob | null;
    caption?: string;
    transcript?: string;
    ocrText?: string;
    linkUrl?: string;
    linkTitle?: string;
    durationMs?: number | null;
    rotation?: number;
  }) => Promise<Attachment>;
  patchAttachment: (id: string, patch: Partial<Attachment>) => Promise<void>;
  removeAttachment: (id: string) => Promise<void>;
  reorderAttachment: (id: string, dir: -1 | 1) => Promise<void>;
  ingestFiles: (files: File[]) => Promise<string | null>;
  ingestText: (text: string) => Promise<string | null>;
  unlock: (pin: string) => Promise<boolean>;
  setPin: (pin: string) => Promise<void>;
  clearPin: (pin: string) => Promise<boolean>;
  downloadExport: () => Promise<void>;
  importZipFile: (file: File) => Promise<void>;
  syncPacket: () => SyncPacket;
  importSync: (packet: SyncPacket) => Promise<{ applied: number; conflicts: number }>;
  syncAccount: () => Promise<void>;
  resolveConflict: (id: string, choice: "local" | "incoming" | "both") => Promise<void>;
};

let bootPromise: Promise<void> | null = null;

function replaceNote(notes: Note[], note: Note): Note[] {
  const index = notes.findIndex((row) => row.id === note.id);
  if (index < 0) return [note, ...notes];
  const next = notes.slice();
  next[index] = note;
  return next;
}

const HISTORY_FIELDS = ["title", "body", "checklist"] as const;
const HISTORY_GAP_MS = 30_000;
const HISTORY_KEEP = 20;

function historyBlank(field: (typeof HISTORY_FIELDS)[number], value: FieldSnap["value"]): boolean {
  if (field === "checklist") return Array.isArray(value) && value.length === 0;
  return !String(value).trim();
}

const historySeen = new Map<string, number>();

async function rememberHistory(before: Note, after: Note, now: number) {
  let existing: FieldSnap[] | null = null;
  for (const field of HISTORY_FIELDS) {
    if (valuesEqual(before[field].value, after[field].value)) continue;
    if (historyBlank(field, before[field].value)) continue;
    const key = `${before.id}:${field}`;
    const seen = historySeen.get(key);
    if (seen && now - seen < HISTORY_GAP_MS) continue;
    existing ??= await db.historyFor(before.id);
    const recent = existing.filter((row) => row.field === field).sort((a, b) => b.at - a.at)[0];
    if (recent && now - recent.at < HISTORY_GAP_MS) {
      historySeen.set(key, recent.at);
      continue;
    }
    const row: FieldSnap = {
      id: crypto.randomUUID(),
      noteId: before.id,
      field,
      value: structuredClone(before[field].value) as FieldSnap["value"],
      at: now,
    };
    await db.putHistory(row);
    historySeen.set(key, now);
    const mine = [row, ...existing.filter((item) => item.field === field)].sort((a, b) => b.at - a.at);
    existing = [row, ...existing];
    await Promise.all(mine.slice(HISTORY_KEEP).map((extra) => db.deleteHistory(extra.id)));
  }
}

async function rememberConflict(conflict: Conflict, current: Conflict[]): Promise<Conflict[]> {
  const prior = current.find((row) => row.noteId === conflict.noteId && row.field === conflict.field);
  if (!prior) {
    await db.putConflict(conflict);
    return [...current, conflict];
  }
  const next = { ...prior, ...conflict, id: prior.id };
  await db.putConflict(next);
  return current.map((row) => (row.id === prior.id ? next : row));
}

async function dropBlobs(attachments: Attachment[], noteId?: string) {
  const doomed = noteId ? attachments.filter((row) => row.noteId === noteId) : attachments;
  for (const row of doomed) {
    const stillUsed = attachments.some((other) => other.blobId && other.blobId === row.blobId && other.id !== row.id);
    if (row.blobId && !stillUsed) await db.deleteBlob(row.blobId);
    await db.deleteAttachment(row.id);
  }
}

export const useFieldbook = create<State>((set, get) => ({
  ready: false,
  notes: [],
  attachments: [],
  conflicts: [],
  pinSet: false,
  unlocked: false,
  deviceId: "",
  query: "",
  tag: null,
  kinds: [],
  selected: [],
  openNoteId: null,
  banner: null,
  focusSearch: 0,
  resumed: false,
  bodyFocusId: null,

  boot: () => {
    if (!bootPromise) {
      bootPromise = (async () => {
        const [notes, attachments, conflicts, pin, device] = await Promise.all([
          db.notes(),
          db.attachments(),
          db.conflicts(),
          db.getMeta("pin"),
          db.getMeta("deviceId"),
        ]);
        let deviceId = device?.value ?? "";
        if (!deviceId) {
          deviceId = crypto.randomUUID();
          await db.putMeta({ key: "deviceId", value: deviceId });
        }
        const now = Date.now();
        const expired = notes.filter((note) => note.deletedAt.value != null && now - note.deletedAt.value > TRASH_MS);
        let nextNotes = notes.map((note) => (note.mode ? note : { ...note, mode: "note" as const }));
        let nextAttachments = attachments;
        for (const note of expired) {
          await dropBlobs(nextAttachments, note.id);
          nextAttachments = nextAttachments.filter((row) => row.noteId !== note.id);
          await db.deleteNote(note.id);
          nextNotes = nextNotes.filter((row) => row.id !== note.id);
        }
        set({
          ready: true,
          notes: nextNotes,
          attachments: nextAttachments,
          conflicts,
          pinSet: Boolean(pin?.hash),
          unlocked: !pin?.hash,
          deviceId,
        });
      })().catch((error: unknown) => {
        bootPromise = null;
        set({
          ready: true,
          banner: error instanceof Error ? error.message : "Fieldbook could not open its notebook.",
        });
      });
    }
    return bootPromise;
  },

  setQuery: (query) => set({ query }),
  setTag: (tag) => set({ tag }),
  toggleKind: (kind) =>
    set((state) => ({
      kinds: state.kinds.includes(kind) ? state.kinds.filter((item) => item !== kind) : [...state.kinds, kind],
    })),
  setKinds: (kinds) => set({ kinds }),
  toggleSelected: (id) =>
    set((state) => ({
      selected: state.selected.includes(id) ? state.selected.filter((item) => item !== id) : [...state.selected, id],
    })),
  clearSelected: () => set({ selected: [] }),
  setOpenNoteId: (id) => set({ openNoteId: id }),
  setBanner: (banner) => set({ banner }),
  requestSearchFocus: () => set((state) => ({ focusSearch: state.focusSearch + 1 })),
  markResumed: () => set({ resumed: true }),
  armBodyFocus: (id) => set({ bodyFocusId: id }),
  clearBodyFocus: () => set({ bodyFocusId: null }),

  createNote: (title, inbox = false, mode = "note") => {
    const note = blankNote(crypto.randomUUID(), title.trim(), Date.now(), inbox, mode);
    set({ notes: [note, ...get().notes] });
    void writeNote(note.id, () => db.putNote(note));
    return note;
  },

  patchNote: async (id, recipe) => {
    const current = get().notes.find((note) => note.id === id);
    if (!current) return;
    const note = structuredClone(current);
    const now = Date.now();
    recipe(note, now);
    note.updatedAt = now;
    await rememberHistory(current, note, now);
    set({ notes: replaceNote(get().notes, note) });
    await writeNote(note.id, () => db.putNote(note));
  },

  touchOpened: async (id) => {
    const opened = Date.now();
    const current = get().notes.find((note) => note.id === id);
    if (!current) return;
    set({ notes: replaceNote(get().notes, { ...current, lastOpenedAt: opened }) });
    await writeNote(id, async () => {
      const latest = get().notes.find((note) => note.id === id);
      if (!latest) return;
      await db.putNote(latest);
    });
  },

  softDelete: async (ids) => {
    const now = Date.now();
    for (const id of ids) {
      await get().patchNote(id, (note, at) => {
        note.deletedAt = bumpField(note.deletedAt, at, at);
        note.inbox = false;
      });
    }
    set({ selected: get().selected.filter((id) => !ids.includes(id)), banner: null });
    void now;
  },

  restore: async (id) => {
    await get().patchNote(id, (note, now) => {
      note.deletedAt = bumpField(note.deletedAt, null, now);
    });
  },

  purgeOne: async (id) => {
    const attachments = get().attachments;
    await dropBlobs(attachments, id);
    await db.deleteNote(id);
    await db.deleteHistoryFor(id);
    const conflicts = get().conflicts.filter((row) => row.noteId === id);
    for (const row of conflicts) await db.deleteConflict(row.id);
    set({
      notes: get().notes.filter((note) => note.id !== id),
      attachments: get().attachments.filter((row) => row.noteId !== id),
      conflicts: get().conflicts.filter((row) => row.noteId !== id),
    });
  },

  renameTag: async (from, to) => {
    const next = to.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!next || next === from) return;
    const ids = get().notes.filter((note) => note.tag.value === from).map((note) => note.id);
    for (const id of ids) {
      await get().patchNote(id, (note, now) => {
        note.tag = bumpField(note.tag, next, now);
      });
    }
  },

  bulkTag: async (ids, tag) => {
    const next = tag.trim().replace(/\s+/g, " ").slice(0, 40);
    for (const id of ids) {
      await get().patchNote(id, (note, now) => {
        note.tag = bumpField(note.tag, next, now);
        if (next) note.inbox = false;
      });
    }
    set({ selected: [] });
  },

  clearInbox: async (id) => {
    const current = get().notes.find((note) => note.id === id);
    if (!current || !current.inbox) return;
    const note = { ...current, inbox: false, updatedAt: Date.now() };
    await db.putNote(note);
    set({ notes: replaceNote(get().notes, note) });
  },

  addAttachment: async (input) => {
    const siblings = get().attachments.filter((row) => row.noteId === input.noteId);
    const order = siblings.reduce((max, row) => Math.max(max, row.order), 0) + 1;
    let blobId: string | null = null;
    if (input.blob) {
      blobId = crypto.randomUUID();
      await db.putBlob(blobId, input.blob);
    }
    const row: Attachment = {
      id: crypto.randomUUID(),
      noteId: input.noteId,
      kind: input.kind,
      name: input.name,
      mime: input.mime,
      size: input.blob?.size ?? 0,
      createdAt: Date.now(),
      order,
      caption: input.caption ?? "",
      transcript: input.transcript ?? "",
      ocrText: input.ocrText ?? "",
      rotation: input.rotation ?? 0,
      linkUrl: input.linkUrl ?? "",
      linkTitle: input.linkTitle ?? "",
      durationMs: input.durationMs ?? null,
      blobId,
    };
    await db.putAttachment(row);
    set({ attachments: [...get().attachments, row] });
    await get().patchNote(input.noteId, (note) => {
      note.updatedAt = Date.now();
    });
    return row;
  },

  patchAttachment: async (id, patch) => {
    const current = get().attachments.find((row) => row.id === id);
    if (!current) return;
    const row = { ...current, ...patch, id: current.id, noteId: current.noteId };
    await db.putAttachment(row);
    set({ attachments: get().attachments.map((item) => (item.id === id ? row : item)) });
  },

  removeAttachment: async (id) => {
    const row = get().attachments.find((item) => item.id === id);
    if (!row) return;
    const rest = get().attachments.filter((item) => item.id !== id);
    if (row.blobId && !rest.some((item) => item.blobId === row.blobId)) await db.deleteBlob(row.blobId);
    await db.deleteAttachment(id);
    set({ attachments: rest });
  },

  reorderAttachment: async (id, dir) => {
    const row = get().attachments.find((item) => item.id === id);
    if (!row) return;
    const siblings = get()
      .attachments.filter((item) => item.noteId === row.noteId)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    const index = siblings.findIndex((item) => item.id === id);
    const swap = siblings[index + dir];
    if (!swap) return;
    const left = { ...row, order: swap.order };
    const right = { ...swap, order: row.order };
    if (left.order === right.order) {
      left.order = index + dir;
      right.order = index;
    }
    await db.putAttachment(left);
    await db.putAttachment(right);
    set({
      attachments: get().attachments.map((item) => {
        if (item.id === left.id) return left;
        if (item.id === right.id) return right;
        return item;
      }),
    });
  },

  ingestFiles: async (files) => {
    if (!files.length) return null;
    const open = get().openNoteId;
    const openNote = open ? get().notes.find((note) => note.id === open && note.deletedAt.value == null) : undefined;
    let noteId = openNote?.id ?? null;
    if (!noteId) {
      const note = await get().createNote("", true);
      noteId = note.id;
    }
    for (const file of files) {
      if (file.size > 40 * 1024 * 1024) {
        set({ banner: `${file.name} is over 40 MB and was skipped.` });
        continue;
      }
      const kind: AttachmentKind = file.type.startsWith("image/")
        ? "photo"
        : file.type.startsWith("video/")
          ? "video"
          : file.type.startsWith("audio/")
            ? "voice"
            : "file";
      if (kind === "video") {
        try {
          const { assertVideoLength } = await import("./media");
          await assertVideoLength(file);
        } catch (error) {
          set({ banner: error instanceof Error ? error.message : "That video was skipped." });
          continue;
        }
      }
      const row = await get().addAttachment({
        noteId,
        kind,
        name: file.name || kind,
        mime: file.type || "application/octet-stream",
        blob: file,
      });
      if (kind === "photo") {
        const { readImageText } = await import("./media");
        const read = await readImageText(file);
        if (read.text) await get().patchAttachment(row.id, { ocrText: read.text });
      }
    }
    return noteId;
  },

  ingestText: async (text) => {
    const value = text.trim();
    if (!value) return null;
    const { isHttpUrl } = await import("./format");
    const open = get().openNoteId;
    const openNote = open ? get().notes.find((note) => note.id === open && note.deletedAt.value == null) : undefined;
    if (openNote && isHttpUrl(value)) {
      await get().addAttachment({
        noteId: openNote.id,
        kind: "link",
        name: value,
        mime: "text/uri-list",
        linkUrl: value,
        linkTitle: new URL(value).hostname,
      });
      return openNote.id;
    }
    if (openNote) {
      await get().patchNote(openNote.id, (note, now) => {
        const body = note.body.value.trim() ? `${note.body.value.replace(/\s*$/, "")}\n\n${value}` : value;
        note.body = bumpField(note.body, body, now);
      });
      return openNote.id;
    }
    if (isHttpUrl(value)) {
      const note = await get().createNote("", true);
      await get().addAttachment({
        noteId: note.id,
        kind: "link",
        name: value,
        mime: "text/uri-list",
        linkUrl: value,
        linkTitle: new URL(value).hostname,
      });
      return note.id;
    }
    const note = await get().createNote("", true);
    await get().patchNote(note.id, (row, now) => {
      row.body = bumpField(row.body, value, now);
    });
    return note.id;
  },

  unlock: async (pin) => {
    const row = await db.getMeta("pin");
    if (!row) {
      set({ unlocked: true, pinSet: false });
      return true;
    }
    const hash = await hashPin(pin, saltFromString(row.salt));
    const ok = pinsMatch(hash, row.hash);
    if (ok) set({ unlocked: true });
    return ok;
  },

  setPin: async (pin) => {
    const salt = randomSalt();
    const hash = await hashPin(pin, salt);
    await db.putMeta({ key: "pin", salt: saltToString(salt), hash });
    set({ pinSet: true, unlocked: true });
  },

  clearPin: async (pin) => {
    const ok = await get().unlock(pin);
    if (!ok) return false;
    await db.deleteMeta("pin");
    set({ pinSet: false, unlocked: true });
    return true;
  },

  downloadExport: async () => {
    const blob = await exportZip(get().notes, get().attachments);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fieldbook-${new Date().toISOString().slice(0, 10)}.zip`;
    link.click();
    URL.revokeObjectURL(url);
  },

  importZipFile: async (file) => {
    const { manifest, files } = await readZip(file);
    let conflicts = get().conflicts;
    let applied = 0;
    const notes = get().notes.slice();
    for (const remote of manifest.notes) {
      const local = notes.find((note) => note.id === remote.id);
      const result = applyRemoteNote(local, remote, Date.now(), () => crypto.randomUUID());
      await db.putNote(result.note);
      const index = notes.findIndex((note) => note.id === result.note.id);
      if (index < 0) notes.push(result.note);
      else notes[index] = result.note;
      for (const conflict of result.conflicts) conflicts = await rememberConflict(conflict, conflicts);
      applied += 1;
    }
    let attachments = get().attachments.slice();
    for (const incoming of manifest.attachments ?? []) {
      const path = manifest.media?.[incoming.id];
      const bytes = path ? files[path] : undefined;
      const existing = attachments.find((row) => row.id === incoming.id);
      if (!existing) {
        let blobId = incoming.blobId;
        if (bytes) {
          blobId = blobId || crypto.randomUUID();
          await db.putBlob(blobId, blobFromZip(bytes, incoming.mime));
        }
        const row = { ...incoming, blobId };
        await db.putAttachment(row);
        attachments.push(row);
        continue;
      }
      if (bytes && existing.blobId && !(await db.getBlob(existing.blobId))) {
        await db.putBlob(existing.blobId, blobFromZip(bytes, incoming.mime));
      }
      const filled: Attachment = {
        ...existing,
        caption: existing.caption || incoming.caption,
        transcript: existing.transcript || incoming.transcript,
        ocrText: existing.ocrText || incoming.ocrText,
        linkTitle: existing.linkTitle || incoming.linkTitle,
        rotation: existing.rotation || incoming.rotation,
      };
      if (JSON.stringify(filled) !== JSON.stringify(existing)) {
        await db.putAttachment(filled);
        attachments = attachments.map((row) => (row.id === filled.id ? filled : row));
      }
    }
    set({
      notes,
      attachments,
      conflicts,
      banner:
        conflicts.length > get().conflicts.length
          ? "Imported. Some fields changed in both copies — choose which to keep."
          : `Imported ${applied} notes.`,
    });
  },

  syncPacket: () => ({
    kind: "fieldbook-sync",
    version: 1,
    deviceId: get().deviceId,
    exportedAt: Date.now(),
    notes: get().notes,
  }),

  importSync: async (packet) => {
    if (packet.kind !== "fieldbook-sync" || !Array.isArray(packet.notes)) {
      throw new Error("That file is not a Fieldbook sync packet.");
    }
    let conflicts = get().conflicts;
    const before = conflicts.length;
    const notes = get().notes.slice();
    let applied = 0;
    for (const remote of packet.notes) {
      const local = notes.find((note) => note.id === remote.id);
      const result = applyRemoteNote(local, remote, Date.now(), () => crypto.randomUUID());
      if (result.changed || !local) {
        await db.putNote(result.note);
        const index = notes.findIndex((note) => note.id === result.note.id);
        if (index < 0) notes.push(result.note);
        else notes[index] = result.note;
        applied += 1;
      }
      for (const conflict of result.conflicts) conflicts = await rememberConflict(conflict, conflicts);
    }
    set({ notes, conflicts });
    return { applied, conflicts: conflicts.length - before };
  },

  syncAccount: async () => {
    const remote = await pullAccount();
    let conflicts = get().conflicts;
    const before = conflicts.length;
    const notes = get().notes.slice();
    for (const incoming of remote.notes) {
      const local = notes.find((note) => note.id === incoming.id);
      const result = applyRemoteNote(local, incoming, Date.now(), () => crypto.randomUUID());
      if (result.changed || !local) {
        await db.putNote(result.note);
        const index = notes.findIndex((note) => note.id === result.note.id);
        if (index < 0) notes.push(result.note);
        else notes[index] = result.note;
      }
      for (const conflict of result.conflicts) conflicts = await rememberConflict(conflict, conflicts);
    }
    let attachments = get().attachments.slice();
    for (const incoming of remote.attachments) {
      const existing = attachments.find((row) => row.id === incoming.id);
      if (!existing) {
        const row = { ...incoming, blobId: null };
        await db.putAttachment(row);
        attachments.push(row);
        continue;
      }
      const filled: Attachment = {
        ...existing,
        caption: existing.caption || incoming.caption,
        transcript: existing.transcript || incoming.transcript,
        ocrText: existing.ocrText || incoming.ocrText,
        linkTitle: existing.linkTitle || incoming.linkTitle,
        linkUrl: existing.linkUrl || incoming.linkUrl,
        rotation: existing.rotation || incoming.rotation,
      };
      if (JSON.stringify(filled) !== JSON.stringify(existing)) {
        await db.putAttachment(filled);
        attachments = attachments.map((row) => (row.id === filled.id ? filled : row));
      }
    }
    set({ notes, attachments, conflicts });
    const blocked = new Set(conflicts.map((row) => row.noteId));
    await pushAccount({
      data: {
        notes: notes.filter((note) => !blocked.has(note.id)),
        attachments: attachments.map((row) => ({ ...row, blobId: null })),
      },
    });
    const added = conflicts.length - before;
    set({
      banner: added
        ? `Synced. ${added} field${added === 1 ? "" : "s"} changed in both places — choose which to keep.`
        : "Synced with your account. Photos and voice stay on this device.",
    });
  },

  resolveConflict: async (id, choice) => {
    const conflict = get().conflicts.find((row) => row.id === id);
    if (!conflict) return;
    const note = get().notes.find((row) => row.id === conflict.noteId);
    if (!note) {
      await db.deleteConflict(id);
      set({ conflicts: get().conflicts.filter((row) => row.id !== id) });
      return;
    }
    const now = Date.now();
    if (choice === "local") {
      const next = resolveKeepLocal(note, conflict, now);
      await db.putNote(next);
      set({ notes: replaceNote(get().notes, next) });
    } else if (choice === "incoming") {
      const next = resolveKeepIncoming(note, conflict, now);
      await db.putNote(next);
      set({ notes: replaceNote(get().notes, next) });
    } else {
      const copy = structuredClone(note);
      copy.id = crypto.randomUUID();
      copy.createdAt = now;
      copy.updatedAt = now;
      copy.lastOpenedAt = null;
      copy.inbox = false;
      const rev = Math.max(note[conflict.field].rev, conflict.incomingRev) + 1;
      writeField(copy, conflict.field, {
        value: structuredClone(conflict.incomingValue),
        rev,
        baseRev: rev,
        updatedAt: now,
      });
      if (conflict.field !== "title") {
        copy.title = {
          ...copy.title,
          value: `${copy.title.value || "Untitled"} (other)`,
          rev: copy.title.rev + 1,
          updatedAt: now,
        };
      }
      await db.putNote(copy);
      const kept = resolveKeepLocal(note, conflict, now);
      await db.putNote(kept);
      const clones = get()
        .attachments.filter((row) => row.noteId === note.id)
        .map((row) => ({ ...row, id: crypto.randomUUID(), noteId: copy.id }));
      for (const row of clones) await db.putAttachment(row);
      set({
        notes: replaceNote(replaceNote(get().notes, kept), copy),
        attachments: [...get().attachments, ...clones],
      });
    }
    await db.deleteConflict(id);
    set({ conflicts: get().conflicts.filter((row) => row.id !== id) });
  },
}));
