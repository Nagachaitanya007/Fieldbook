import { useEffect, useState } from "react";
import { db } from "@/fieldbook/db";
import { previewField } from "@/fieldbook/format";
import { useFieldbook } from "@/fieldbook/store";
import { bumpField, type FieldSnap } from "@/fieldbook/types";

export function FieldHistory({ noteId }: { noteId: string }) {
  const patchNote = useFieldbook((state) => state.patchNote);
  const [rows, setRows] = useState<FieldSnap[]>([]);

  useEffect(() => {
    let dead = false;
    void db.historyFor(noteId).then((next) => {
      if (!dead) setRows(next.sort((a, b) => b.at - a.at));
    });
    return () => {
      dead = true;
    };
  }, [noteId]);

  if (!rows.length) return null;

  return (
    <details className="group mt-8">
      <summary className="flex min-h-12 list-none items-center text-sm font-medium text-muted [&::-webkit-details-marker]:hidden">
        Earlier versions
      </summary>
      <ul className="mt-2 space-y-3">
        {rows.slice(0, 12).map((row) => (
          <li key={row.id} className="rounded-xl bg-paper p-3">
            <p className="text-sm text-muted capitalize">
              {row.field} · {new Date(row.at).toLocaleString()}
            </p>
            <p className="mt-1 line-clamp-4 text-sm whitespace-pre-wrap">{previewField(row.field, row.value)}</p>
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center font-medium"
              onClick={() => {
                const note = useFieldbook.getState().notes.find((item) => item.id === noteId);
                if (!note) return;
                const current = note[row.field].value;
                void db
                  .putHistory({
                    id: crypto.randomUUID(),
                    noteId,
                    field: row.field,
                    value: structuredClone(current) as FieldSnap["value"],
                    at: Date.now(),
                  })
                  .then(() =>
                    patchNote(noteId, (target, now) => {
                      if (row.field === "title" && typeof row.value === "string") {
                        target.title = bumpField(target.title, row.value, now);
                      } else if (row.field === "body" && typeof row.value === "string") {
                        target.body = bumpField(target.body, row.value, now);
                      } else if (row.field === "checklist" && Array.isArray(row.value)) {
                        target.checklist = bumpField(target.checklist, row.value, now);
                      }
                    }),
                  )
                  .then(() => db.historyFor(noteId))
                  .then((next) => setRows(next.sort((a, b) => b.at - a.at)));
              }}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}