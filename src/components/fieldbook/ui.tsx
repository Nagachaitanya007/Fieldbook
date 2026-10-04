import { Link } from "@tanstack/react-router";
import { clsx } from "clsx";
import { ArrowLeft } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect } from "react";
import { useFieldbook } from "@/fieldbook/store";

export const fieldClass =
  "min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const iconBtn =
  "grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "quiet" | "ghost" | "danger";
};

export function Button({ variant = "quiet", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-4 text-base font-medium transition-[transform,background-color,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-50",
        variant === "primary" && "bg-accent text-accent-fg",
        variant === "quiet" && "border border-line bg-card text-ink",
        variant === "ghost" && "bg-transparent text-ink",
        variant === "danger" && "border border-line bg-card text-danger",
        className,
      )}
      {...props}
    />
  );
}

export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center" role="presentation" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90dvh] w-full overflow-y-auto rounded-xl border border-line bg-card p-4 sm:p-5 ${wide ? "max-w-4xl" : "max-w-md"}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-balance">{title}</h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function EmptyCopy({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-4 py-10">
      <p className="text-xl font-semibold text-balance">{title}</p>
      <p className="mt-2 max-w-sm text-pretty text-muted">{body}</p>
    </div>
  );
}

export function BackLink() {
  const notes = useFieldbook((state) => state.notes);
  const last = [...notes]
    .filter((note) => note.deletedAt.value == null)
    .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || b.updatedAt - a.updatedAt)[0];
  if (!last) {
    return (
      <Link to="/" aria-label="Back" className={iconBtn}>
        <ArrowLeft />
      </Link>
    );
  }
  return (
    <Link to="/note/$noteId" params={{ noteId: last.id }} aria-label="Back" className={iconBtn}>
      <ArrowLeft />
    </Link>
  );
}

