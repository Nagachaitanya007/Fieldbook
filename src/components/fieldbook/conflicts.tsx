import { fieldLabel, previewField } from "@/fieldbook/format";
import { useFieldbook } from "@/fieldbook/store";
import { Button } from "./ui";

export function ConflictCards({ noteId }: { noteId?: string }) {
  const conflicts = useFieldbook((state) => state.conflicts);
  const notes = useFieldbook((state) => state.notes);
  const resolve = useFieldbook((state) => state.resolveConflict);
  const rows = noteId ? conflicts.filter((row) => row.noteId === noteId) : conflicts;
  if (!rows.length) return null;

  return (
    <div className="space-y-3">
      {rows.map((conflict) => {
        const note = notes.find((item) => item.id === conflict.noteId);
        return (
          <article key={conflict.id} className="rounded-lg border border-line bg-card p-4">
            <h2 className="font-medium">
              {fieldLabel(conflict.field)}
              {note ? ` · ${note.title.value || "Untitled"}` : ""}
            </h2>
            <p className="mt-1 text-sm text-muted">This field changed in two places. Both copies are kept until you choose. Nothing was overwritten.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <pre className="whitespace-pre-wrap rounded-md border border-line bg-paper p-3 text-sm">{previewField(conflict.field, conflict.localValue)}</pre>
              <pre className="whitespace-pre-wrap rounded-md border border-line bg-paper p-3 text-sm">{previewField(conflict.field, conflict.incomingValue)}</pre>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void resolve(conflict.id, "local")}>
                Keep this copy
              </Button>
              <Button onClick={() => void resolve(conflict.id, "incoming")}>Use the other</Button>
              <Button onClick={() => void resolve(conflict.id, "both")}>Keep both</Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
