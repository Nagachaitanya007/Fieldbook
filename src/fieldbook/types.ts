export const NOTE_FIELDS = [
  "title",
  "body",
  "tag",
  "pinned",
  "checklist",
  "deletedAt",
] as const;

export type NoteField = (typeof NOTE_FIELDS)[number];

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
};

export type Field<T> = {
  value: T;
  rev: number;
  baseRev: number;
  updatedAt: number;
};

export type NoteMode = "note" | "groceries" | "packing" | "meeting" | "recipe" | "journal" | "reading";

export type Note = {
  id: string;
  title: Field<string>;
  body: Field<string>;
  tag: Field<string>;
  pinned: Field<boolean>;
  checklist: Field<ChecklistItem[]>;
  deletedAt: Field<number | null>;
  inbox: boolean;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  mode: NoteMode;
};

export type AttachmentKind = "photo" | "voice" | "video" | "file" | "link";

export type KindFilter = "voice" | "photo" | "video" | "file";

export type Attachment = {
  id: string;
  noteId: string;
  kind: AttachmentKind;
  name: string;
  mime: string;
  size: number;
  createdAt: number;
  order: number;
  caption: string;
  transcript: string;
  ocrText: string;
  rotation: number;
  linkUrl: string;
  linkTitle: string;
  durationMs: number | null;
  blobId: string | null;
};

export type Conflict = {
  id: string;
  noteId: string;
  field: NoteField;
  localValue: unknown;
  localRev: number;
  incomingValue: unknown;
  incomingRev: number;
  incomingBaseRev: number;
  incomingUpdatedAt: number;
  createdAt: number;
};

export type FieldSnap = {
  id: string;
  noteId: string;
  field: "title" | "body" | "checklist";
  value: string | ChecklistItem[];
  at: number;
};

export type PinRecord = {
  salt: string;
  hash: string;
};

export type SyncPacket = {
  kind: "fieldbook-sync";
  version: 1;
  deviceId: string;
  exportedAt: number;
  notes: Note[];
};

export const TRASH_MS = 30 * 24 * 60 * 60 * 1000;
export const VIDEO_MAX_SEC = 60;
export const FILE_MAX_BYTES = 40 * 1024 * 1024;

export function makeField<T>(value: T, now = Date.now()): Field<T> {
  return { value, rev: 1, baseRev: 1, updatedAt: now };
}

export function writeField(note: Note, field: NoteField, next: Field<unknown>): void {
  switch (field) {
    case "title":
      note.title = next as Field<string>;
      return;
    case "body":
      note.body = next as Field<string>;
      return;
    case "tag":
      note.tag = next as Field<string>;
      return;
    case "pinned":
      note.pinned = next as Field<boolean>;
      return;
    case "checklist":
      note.checklist = next as Field<ChecklistItem[]>;
      return;
    case "deletedAt":
      note.deletedAt = next as Field<number | null>;
      return;
    default: {
      const unreachable: never = field;
      throw new Error(`Unknown field ${String(unreachable)}`);
    }
  }
}

export function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function bumpField<T>(field: Field<T>, value: T, now: number): Field<T> {
  if (valuesEqual(field.value, value)) return field;
  return {
    value,
    rev: field.rev + 1,
    baseRev: field.baseRev,
    updatedAt: now,
  };
}

export function blankNote(id: string, title: string, now = Date.now(), inbox = false, mode: NoteMode = "note"): Note {
  return {
    id,
    title: makeField(title, now),
    body: makeField("", now),
    tag: makeField("", now),
    pinned: makeField(false, now),
    checklist: makeField<ChecklistItem[]>([], now),
    deletedAt: makeField<number | null>(null, now),
    inbox,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    mode,
  };
}
