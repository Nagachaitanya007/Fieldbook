import type { ReactNode } from "react";
import type { Attachment, Note } from "./types";

export function displayTitle(note: Pick<Note, "title">): string {
  const title = note.title.value.trim();
  return title || "Untitled";
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function daysLeft(deletedAt: number, now = Date.now()): number {
  const remain = deletedAt + 30 * 24 * 60 * 60 * 1000 - now;
  return Math.max(0, Math.ceil(remain / (24 * 60 * 60 * 1000)));
}

function safeName(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned.slice(0, 48);
}

export function noteFileName(note: Note): string {
  return `notes/${safeName(note.title.value) || "untitled"}-${note.id.slice(0, 8)}.txt`;
}

export function mediaPath(att: Attachment): string {
  return `media/${att.id}-${safeName(att.name) || att.kind}`;
}

export function noteToText(note: Note, attachments: Attachment[]): string {
  const lines = [
    displayTitle(note),
    "",
    `Tag: ${note.tag.value || "—"}`,
    `Pinned: ${note.pinned.value ? "yes" : "no"}`,
    `Created: ${new Date(note.createdAt).toISOString()}`,
    `Updated: ${new Date(note.updatedAt).toISOString()}`,
    "",
    note.body.value.trim() || "(no body)",
    "",
    "Checklist:",
  ];
  if (!note.checklist.value.length) lines.push("(none)");
  for (const item of note.checklist.value) {
    lines.push(`${item.done ? "[x]" : "[ ]"} ${item.text}`);
  }
  lines.push("", "Attachments:");
  const rows = attachments.filter((row) => row.noteId === note.id);
  if (!rows.length) lines.push("(none)");
  for (const row of rows) {
    if (row.kind === "link") {
      lines.push(`- link: ${row.linkUrl}`);
      if (row.linkTitle) lines.push(`  title: ${row.linkTitle}`);
      continue;
    }
    lines.push(`- ${row.kind}: ${mediaPath(row)}`);
    if (row.caption) lines.push(`  caption: ${row.caption}`);
    if (row.transcript) lines.push(`  transcript: ${row.transcript}`);
    if (row.ocrText) lines.push(`  text: ${row.ocrText}`);
  }
  lines.push("");
  return lines.join("\n");
}

function inlineNodes(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split("**");
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return (
        <strong key={`${keyPrefix}-b${index}`} className="font-semibold">
          {part}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-t${index}`}>{part}</span>;
  });
}

export function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let listStart = 0;

  const flush = (key: number) => {
    if (!list.length) return;
    blocks.push(
      <ul key={`list-${key}`} className="my-2 list-disc space-y-1 pl-5">
        {list.map((line, index) => (
          <li key={`${key}-${index}`}>{inlineNodes(line, `${key}-${index}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  lines.forEach((line, index) => {
    if (line.startsWith("- ")) {
      if (!list.length) listStart = index;
      list.push(line.slice(2));
      return;
    }
    flush(listStart);
    if (line.startsWith("# ")) {
      flush(listStart);
      const text = line.slice(2);
      blocks.push(
        <h3 key={`h-${index}`} className="mt-3 text-xl font-semibold text-balance">
          {inlineNodes(text, `h${index}`)}
        </h3>,
      );
      return;
    }
    if (!line.trim()) {
      blocks.push(<div key={`sp-${index}`} className="h-2" />);
      return;
    }
    blocks.push(
      <p key={`p-${index}`} className="text-pretty">
        {inlineNodes(line, `p${index}`)}
      </p>,
    );
  });
  flush(listStart);
  return <div className="space-y-1 leading-relaxed">{blocks}</div>;
}

export function wrapSelection(value: string, start: number, end: number): { next: string; from: number; to: number } {
  const selected = value.slice(start, end) || "text";
  const next = `${value.slice(0, start)}**${selected}**${value.slice(end)}`;
  return { next, from: start + 2, to: start + 2 + selected.length };
}

export function toggleList(value: string, start: number, end: number): { next: string; from: number; to: number } {
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const lineEndIdx = value.indexOf("\n", end);
  const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split("\n");
  const listed = lines.every((line) => line.startsWith("- ") || line.length === 0);
  const nextLines = lines.map((line) => {
    if (!line) return line;
    if (listed) return line.startsWith("- ") ? line.slice(2) : line;
    return line.startsWith("- ") ? line : `- ${line}`;
  });
  const nextBlock = nextLines.join("\n");
  return {
    next: value.slice(0, lineStart) + nextBlock + value.slice(lineEnd),
    from: lineStart,
    to: lineStart + nextBlock.length,
  };
}

export function toggleHeading(value: string, start: number, end: number): { next: string; from: number; to: number } {
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const lineEndIdx = value.indexOf("\n", end);
  const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split("\n");
  const headed = lines.every((line) => line.startsWith("# ") || line.length === 0);
  const nextLines = lines.map((line) => {
    if (!line) return line;
    if (headed) return line.startsWith("# ") ? line.slice(2) : line;
    return line.startsWith("# ") ? line : `# ${line.replace(/^- /, "")}`;
  });
  const nextBlock = nextLines.join("\n");
  return {
    next: value.slice(0, lineStart) + nextBlock + value.slice(lineEnd),
    from: lineStart,
    to: lineStart + nextBlock.length,
  };
}

export function insertAt(value: string, start: number, end: number, text: string): { next: string; from: number; to: number } {
  const next = `${value.slice(0, start)}${text}${value.slice(end)}`;
  const cursor = start + text.length;
  return { next, from: cursor, to: cursor };
}

export function formatToday(now = new Date()): string {
  return now.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function shareText(title: string, body: string, note: Note, attachments: Attachment[]): string {
  const lines = [title.trim() || "Untitled", "", body.trim() || "(no body)", ""];
  if (note.checklist.value.length) {
    lines.push("Checklist:");
    for (const item of note.checklist.value) lines.push(`${item.done ? "[x]" : "[ ]"} ${item.text}`);
    lines.push("");
  }
  if (note.tag.value.trim()) lines.push(`Tag: ${note.tag.value.trim()}`, "");
  const rows = attachments.filter((row) => row.noteId === note.id);
  for (const row of rows) {
    if (row.kind === "link") {
      lines.push(row.linkTitle || row.linkUrl);
      if (row.linkUrl) lines.push(row.linkUrl);
      continue;
    }
    const extra = row.transcript.trim() || row.ocrText.trim() || row.caption.trim();
    lines.push(extra ? `${row.kind}: ${extra}` : `${row.kind}: ${row.name}`);
  }
  return `${lines.join("\n").trim()}\n`;
}

export function isHttpUrl(value: string): boolean {
  const text = value.trim();
  if (!/^https?:\/\S+$/i.test(text)) return false;
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function firstLine(value: string, max = 80): string {
  const line = value.split("\n").map((part) => part.trim()).find(Boolean) ?? "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function previewField(field: string, value: unknown): string {
  if (field === "checklist" && Array.isArray(value)) {
    if (!value.length) return "Empty checklist";
    return value
      .map((item) => {
        const row = item as { done?: boolean; text?: string };
        return `${row.done ? "[x]" : "[ ]"} ${row.text ?? ""}`;
      })
      .join("\n");
  }
  if (field === "pinned") return value ? "Pinned" : "Not pinned";
  if (field === "deletedAt") return value ? "In recently deleted" : "Kept";
  if (field === "tag") return String(value || "No tag");
  const text = String(value ?? "").trim();
  return text || "Empty";
}

export function fieldLabel(field: string): string {
  if (field === "deletedAt") return "Deleted";
  return field.charAt(0).toUpperCase() + field.slice(1);
}
