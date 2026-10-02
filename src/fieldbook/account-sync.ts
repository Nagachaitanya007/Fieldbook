import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import type { Attachment, Note } from "./types";

export type AccountCopy = {
  notes: Note[];
  attachments: Attachment[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return asRecord(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function asNote(value: unknown): Note | null {
  const row = asRecord(value);
  if (!row || typeof row.id !== "string" || !row.title || typeof row.title !== "object") return null;
  return row as Note;
}

function asAttachment(value: unknown): Attachment | null {
  const row = asRecord(value);
  if (!row || typeof row.id !== "string" || typeof row.noteId !== "string") return null;
  return { ...(row as Attachment), blobId: null };
}

function asAccountCopy(value: unknown): AccountCopy {
  const row = asRecord(value) ?? {};
  const notes = Array.isArray(row.notes) ? row.notes.flatMap((item) => {
    const note = asNote(item);
    return note ? [note] : [];
  }) : [];
  const attachments = Array.isArray(row.attachments) ? row.attachments.flatMap((item) => {
    const attachment = asAttachment(item);
    return attachment ? [attachment] : [];
  }) : [];
  return { notes, attachments };
}

export const pullAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AccountCopy> => {
    const sql = await getSql();
    const notes = await sql<{ payload: unknown }>`
      select payload from fieldbook_notes where user_id = ${context.userId}
    `;
    const attachments = await sql<{ payload: unknown }>`
      select payload from fieldbook_attachments where user_id = ${context.userId}
    `;
    return {
      notes: notes.flatMap((row) => {
        const note = asNote(row.payload);
        return note ? [note] : [];
      }),
      attachments: attachments.flatMap((row) => {
        const attachment = asAttachment(row.payload);
        return attachment ? [attachment] : [];
      }),
    };
  });

export const pushAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => asAccountCopy(data))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    for (const note of data.notes) {
      await sql`
        insert into fieldbook_notes (user_id, note_id, payload, updated_at)
        values (${context.userId}, ${note.id}, ${JSON.stringify(note)}::jsonb, ${note.updatedAt})
        on conflict (user_id, note_id)
        do update set payload = excluded.payload, updated_at = excluded.updated_at
      `;
    }
    for (const row of data.attachments) {
      const safe = { ...row, blobId: null };
      await sql`
        insert into fieldbook_attachments (user_id, attachment_id, note_id, payload, updated_at)
        values (${context.userId}, ${safe.id}, ${safe.noteId}, ${JSON.stringify(safe)}::jsonb, ${safe.createdAt})
        on conflict (user_id, attachment_id)
        do update set note_id = excluded.note_id, payload = excluded.payload, updated_at = excluded.updated_at
      `;
    }
    return { notes: data.notes.length, attachments: data.attachments.length };
  });
