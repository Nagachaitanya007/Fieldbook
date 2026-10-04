import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useFieldbook } from "@/fieldbook/store";

export const Route = createFileRoute("/_app/new")({
  component: NewNotePage,
});

function NewNotePage() {
  const navigate = useNavigate();
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const note = useFieldbook.getState().createNote("");
    useFieldbook.getState().armBodyFocus(note.id);
    void navigate({ to: "/note/$noteId", params: { noteId: note.id }, replace: true });
  }, [navigate]);

  return <div className="min-h-dvh" aria-busy="true" />;
}
