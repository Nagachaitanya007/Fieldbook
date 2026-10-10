import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { LockScreen } from "@/components/fieldbook/lock";
import { NoteRail } from "@/components/fieldbook/note-list";
import { useFieldbook } from "@/fieldbook/store";
import { useMeetingReminders } from "@/fieldbook/reminders";

export function AppShell() {
  const ready = useFieldbook((state) => state.ready);
  const pinSet = useFieldbook((state) => state.pinSet);
  const unlocked = useFieldbook((state) => state.unlocked);
  const boot = useFieldbook((state) => state.boot);
  const banner = useFieldbook((state) => state.banner);
  const setBanner = useFieldbook((state) => state.setBanner);
  const conflicts = useFieldbook((state) => state.conflicts);
  const openNoteId = useFieldbook((state) => state.openNoteId);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  const openingNote = useRef(false);
  navigateRef.current = navigate;
  const [dragging, setDragging] = useState(false);
  useMeetingReminders();

  useEffect(() => {
    void boot();
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [boot]);

  useEffect(() => {
    if (!ready || (pinSet && !unlocked)) return;

    function typingTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
    }

    async function openIfNeeded(id: string | null) {
      if (!id) return;
      const open = useFieldbook.getState().openNoteId;
      if (id === open) return;
      await navigateRef.current({ to: "/note/$noteId", params: { noteId: id } });
    }

    function onPaste(event: ClipboardEvent) {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length) {
        event.preventDefault();
        void useFieldbook.getState().ingestFiles(files).then((id) => openIfNeeded(id));
        return;
      }
      if (typingTarget(event.target)) return;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!text.trim()) return;
      event.preventDefault();
      void useFieldbook.getState().ingestText(text).then((id) => openIfNeeded(id));
    }

    function onDragOver(event: DragEvent) {
      if (![...(event.dataTransfer?.types ?? [])].includes("Files")) return;
      event.preventDefault();
      setDragging(true);
    }

    function onDrop(event: DragEvent) {
      setDragging(false);
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      void useFieldbook.getState().ingestFiles(files).then((id) => openIfNeeded(id));
    }

    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || typingTarget(event.target)) return;
      if (event.key === "/") {
        event.preventDefault();
        useFieldbook.getState().requestSearchFocus();
        if (path !== "/" && !path.startsWith("/note/")) void navigateRef.current({ to: "/" });
      }
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        if (openingNote.current) return;
        openingNote.current = true;
        const note = useFieldbook.getState().createNote("");
        useFieldbook.getState().armBodyFocus(note.id);
        void navigateRef.current({ to: "/note/$noteId", params: { noteId: note.id } }).finally(() => {
          openingNote.current = false;
        });
      }
    }

    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("keydown", onKey);
    };
  }, [ready, pinSet, unlocked, path]);

  if (pinSet && !unlocked) return <LockScreen />;

  const split = path === "/" || path.startsWith("/note/");

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      {conflicts.length ? (
        <Link to="/conflicts" className="block border-b border-line bg-card px-4 py-3 text-sm">
          {conflicts.length === 1 ? "1 field changed in two places." : `${conflicts.length} fields changed in two places.`} Choose which to keep. Nothing was overwritten.
        </Link>
      ) : null}
      {banner ? (
        <div className="flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3 text-sm">
          <p>{banner}</p>
          <button type="button" className="min-h-11 shrink-0 px-2 font-medium" onClick={() => setBanner(null)}>
            Dismiss
          </button>
        </div>
      ) : null}
      <div className={split ? "flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:overflow-hidden" : "min-h-0 flex-1"}>
        {split ? (
          <aside className="hidden min-h-0 border-line bg-sheet lg:flex lg:h-dvh lg:flex-col lg:border-r">
            <NoteRail />
          </aside>
        ) : null}
        <div className={split ? "min-h-dvh min-w-0 lg:h-dvh lg:overflow-y-auto" : "min-h-dvh"}>
          <Outlet />
        </div>
      </div>
      {dragging ? (
        <div className="pointer-events-none fixed inset-4 z-30 grid place-items-center rounded-xl border border-line bg-paper">
          <p className="px-6 text-center text-lg">{openNoteId ? "Drop to attach it to this note" : "Drop to keep the capture"}</p>
        </div>
      ) : null}
    </div>
  );
}
