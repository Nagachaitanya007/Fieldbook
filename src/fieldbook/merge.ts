import {
  NOTE_FIELDS,
  type Conflict,
  type Note,
  valuesEqual,
  writeField,
} from "./types.ts";

export type MergeResult = {
  note: Note;
  conflicts: Conflict[];
  changed: boolean;
};

function cloneNote(note: Note): Note {
  return structuredClone(note);
}

/** Apply one remote copy of a note. Never overwrites a field both sides changed. */
export function applyRemoteNote(
  local: Note | undefined,
  remote: Note,
  now: number,
  nextId: () => string,
): MergeResult {
  if (!local) {
    const note = cloneNote(remote);
    for (const field of NOTE_FIELDS) {
      const slot = note[field];
      slot.baseRev = slot.rev;
    }
    if (remote.inbox) note.inbox = true;
    return { note, conflicts: [], changed: true };
  }

  const note = cloneNote(local);
  const conflicts: Conflict[] = [];
  let changed = false;

  for (const field of NOTE_FIELDS) {
    const left = note[field];
    const right = remote[field];
    if (!right) continue;

    if (valuesEqual(left.value, right.value)) {
      const rev = Math.max(left.rev, right.rev);
      if (left.rev !== rev || left.baseRev !== rev) {
        left.rev = rev;
        left.baseRev = rev;
        left.updatedAt = Math.max(left.updatedAt, right.updatedAt);
        changed = true;
      }
      continue;
    }

    if (left.rev === right.baseRev && right.rev > left.rev) {
      writeField(note, field, {
        value: structuredClone(right.value),
        rev: right.rev,
        baseRev: right.rev,
        updatedAt: right.updatedAt,
      });
      changed = true;
      continue;
    }

    if (right.rev === left.baseRev && left.rev > left.baseRev) {
      continue;
    }

    conflicts.push({
      id: nextId(),
      noteId: note.id,
      field,
      localValue: structuredClone(left.value),
      localRev: left.rev,
      incomingValue: structuredClone(right.value),
      incomingRev: right.rev,
      incomingBaseRev: right.baseRev,
      incomingUpdatedAt: right.updatedAt,
      createdAt: now,
    });
  }

  if (remote.inbox && !note.inbox) {
    note.inbox = true;
    changed = true;
  }
  note.updatedAt = Math.max(note.updatedAt, remote.updatedAt, now);
  return { note, conflicts, changed: changed || conflicts.length > 0 };
}

export function resolveKeepLocal(note: Note, conflict: Conflict, now: number): Note {
  const next = cloneNote(note);
  const slot = next[conflict.field];
  slot.rev = Math.max(slot.rev, conflict.incomingRev) + 1;
  slot.baseRev = conflict.incomingRev;
  slot.updatedAt = now;
  next.updatedAt = now;
  return next;
}

export function resolveKeepIncoming(note: Note, conflict: Conflict, now: number): Note {
  const next = cloneNote(note);
  const rev = Math.max(next[conflict.field].rev, conflict.incomingRev) + 1;
  writeField(next, conflict.field, {
    value: structuredClone(conflict.incomingValue),
    rev,
    baseRev: rev,
    updatedAt: now,
  });
  next.updatedAt = now;
  return next;
}
