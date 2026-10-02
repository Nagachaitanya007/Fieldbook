import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Inbox, Plus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LockScreen } from "@/components/fieldbook/lock";
import { NoteBrowser } from "@/components/fieldbook/note-list";
import { Sidebar } from "@/components/fieldbook/sidebar";
import { useWide } from "@/components/fieldbook/ui";
import { useFieldbook } from "@/fieldbook/store";

export function AppShell() {
  const ready = useFieldbook((state) => state.ready);
  const pinSet = useFieldbook((state) => state.pinSet);
  const unlocked = useFieldbook((state) => state.unlocked);
  const boot = useFieldbook((state) => state.boot);
  const banner = useFieldbook((state) => state.banner);
  const setBanner = useFieldbook((state) => state.setBanner);
  const conflicts = useFieldbook((state) => state.conflicts);
  const inboxCount = useFieldbook((state) => state.notes.filter((note) => note.inbox && note.deletedAt.value == null).length);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const wide = useWide();
  const [dragging, setDragging] = useState(false);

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
      return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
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
        if (path !== "/") void navigateRef.current({ to: "/" });
      }
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        void navigateRef.current({ to: "/new" });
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

  const showList = path === "/" || path.startsWith("/note/");

  return (
    <div className="min-h-dvh bg-paper text-ink">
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
      <div className="mx-auto flex w-full max-w-7xl items-start">
        <Sidebar />
        {wide && showList ? (
          <div className="sticky top-0 hidden h-dvh w-80 shrink-0 overflow-y-auto border-r border-line xl:block">
            <NoteBrowser />
          </div>
        ) : null}
        <main className="pad-nav min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <nav className="dock fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper lg:hidden" aria-label="Primary">
        <div className="mx-auto grid max-w-lg grid-cols-3">
          <Link
            to="/"
            className="flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium"
            aria-label="Search"
            onClick={() => useFieldbook.getState().requestSearchFocus()}
          >
            <Search aria-hidden="true" />
            Search
          </Link>
          <Link to="/new" className="flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium" aria-label="New note">
            <Plus aria-hidden="true" />
            New
          </Link>
          <Link to="/inbox" className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium" aria-label="Inbox">
            <Inbox aria-hidden="true" />
            Inbox
            {inboxCount > 0 ? <span className="absolute right-6 top-1 tabular-nums text-xs">{inboxCount}</span> : null}
          </Link>
        </div>
      </nav>
      {dragging ? (
        <div className="pointer-events-none fixed inset-4 z-30 grid place-items-center rounded-xl border border-line bg-paper">
          <p className="px-6 text-center font-serif text-3xl text-balance">Drop a photo, file, or clip</p>
        </div>
      ) : null}
    </div>
  );
}
