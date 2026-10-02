import type { Attachment, KindFilter, Note } from "./types";

export function isActive(note: Note): boolean {
  return note.deletedAt.value == null;
}

export function attachmentsFor(all: Attachment[], noteId: string): Attachment[] {
  return all
    .filter((row) => row.noteId === noteId)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function noteHaystack(note: Note, attachments: Attachment[]): string {
  return [
    note.title.value,
    note.body.value,
    note.tag.value,
    ...note.checklist.value.map((item) => item.text),
    ...attachments.map((row) =>
      [row.name, row.caption, row.transcript, row.ocrText, row.linkTitle, row.linkUrl].join("\n"),
    ),
  ]
    .join("\n")
    .toLowerCase();
}

export function snippet(note: Note, attachments: Attachment[], query: string): string {
  const source = [
    note.body.value,
    ...note.checklist.value.map((item) => item.text),
    ...attachments.map((row) => row.transcript || row.ocrText || row.caption || row.name),
  ]
    .filter(Boolean)
    .join(" · ");
  const q = query.trim().toLowerCase();
  if (!q) return source.slice(0, 120);
  const idx = source.toLowerCase().indexOf(q.split(/\s+/)[0] ?? q);
  if (idx < 0) return source.slice(0, 120);
  const start = Math.max(0, idx - 28);
  const cut = source.slice(start, start + 120).trim();
  return start > 0 ? `…${cut}` : cut;
}

function hasKind(attachments: Attachment[], kind: KindFilter): boolean {
  if (kind === "file") return attachments.some((row) => row.kind === "file");
  return attachments.some((row) => row.kind === kind);
}

export function filterNotes(
  notes: Note[],
  attachments: Attachment[],
  opts: { query: string; tag: string | null; kinds: KindFilter[]; inboxOnly?: boolean },
): Note[] {
  const tokens = opts.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return notes.filter((note) => {
    if (!isActive(note)) return false;
    if (opts.inboxOnly && !note.inbox) return false;
    if (opts.tag && note.tag.value !== opts.tag) return false;
    const rows = attachmentsFor(attachments, note.id);
    if (opts.kinds.length && !opts.kinds.some((kind) => hasKind(rows, kind))) return false;
    if (!tokens.length) return true;
    const hay = noteHaystack(note, rows);
    return tokens.every((token) => hay.includes(token));
  });
}

export type SearchHit =
  | { kind: "title"; start: number; end: number }
  | { kind: "body"; start: number; end: number }
  | { kind: "checklist"; itemId: string }
  | { kind: "attachment"; id: string };

export function locateHit(note: Note, attachments: Attachment[], query: string): SearchHit | null {
  const token = query.trim().toLowerCase().split(/\s+/).filter(Boolean)[0];
  if (!token) return null;
  const titleAt = note.title.value.toLowerCase().indexOf(token);
  if (titleAt >= 0) return { kind: "title", start: titleAt, end: titleAt + token.length };
  const bodyAt = note.body.value.toLowerCase().indexOf(token);
  if (bodyAt >= 0) return { kind: "body", start: bodyAt, end: bodyAt + token.length };
  const item = note.checklist.value.find((entry) => entry.text.toLowerCase().includes(token));
  if (item) return { kind: "checklist", itemId: item.id };
  const row = attachments.find((entry) =>
    [entry.caption, entry.transcript, entry.ocrText, entry.name, entry.linkTitle, entry.linkUrl]
      .join("\n")
      .toLowerCase()
      .includes(token),
  );
  return row ? { kind: "attachment", id: row.id } : null;
}

export function sortHome(notes: Note[], query: string): Note[] {
  const searching = query.trim().length > 0;
  return [...notes].sort((a, b) => {
    if (!searching && a.pinned.value !== b.pinned.value) return a.pinned.value ? -1 : 1;
    if (searching) {
      const at = a.title.value.toLowerCase().includes(query.trim().toLowerCase()) ? 1 : 0;
      const bt = b.title.value.toLowerCase().includes(query.trim().toLowerCase()) ? 1 : 0;
      if (at !== bt) return bt - at;
      if (a.pinned.value !== b.pinned.value) return a.pinned.value ? -1 : 1;
    }
    const ao = a.lastOpenedAt ?? a.updatedAt;
    const bo = b.lastOpenedAt ?? b.updatedAt;
    return bo - ao;
  });
}

export function tagCounts(notes: Note[]): { tag: string; count: number }[] {
  const map = new Map<string, number>();
  for (const note of notes) {
    if (!isActive(note) || !note.tag.value) continue;
    map.set(note.tag.value, (map.get(note.tag.value) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
}

export function pinnedNotes(notes: Note[]): Note[] {
  return notes
    .filter((note) => isActive(note) && note.pinned.value)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
