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
  let listKind: "ul" | "ol" | null = null;
  let listStart = 0;

  const flush = (key: number) => {
    if (!list.length || !listKind) return;
    const items = list.map((line, index) => <li key={`${key}-${index}`}>{inlineNodes(line, `${key}-${index}`)}</li>);
    blocks.push(
      listKind === "ol" ? (
        <ol key={`list-${key}`} className="my-2 list-decimal space-y-1 pl-5">
          {items}
        </ol>
      ) : (
        <ul key={`list-${key}`} className="my-2 list-disc space-y-1 pl-5">
          {items}
        </ul>
      ),
    );
    list = [];
    listKind = null;
  };

  lines.forEach((line, index) => {
    const bullet = line.startsWith("- ");
    const numbered = /^(\d{1,3})\. (.*)$/.exec(line);
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      if (listKind && listKind !== kind) flush(listStart);
      if (!list.length) listStart = index;
      listKind = kind;
      list.push(bullet ? line.slice(2) : (numbered?.[2] ?? ""));
      return;
    }
    flush(listStart);
    if (line.startsWith("### ")) {
      blocks.push(
        <h5 key={`h-${index}`} className="mt-3 text-lg font-semibold text-balance">
          {inlineNodes(line.slice(4), `h${index}`)}
        </h5>,
      );
      return;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h4 key={`h-${index}`} className="mt-3 text-xl font-semibold text-balance">
          {inlineNodes(line.slice(3), `h${index}`)}
        </h4>,
      );
      return;
    }
    if (line.startsWith("# ")) {
      blocks.push(
        <h3 key={`h-${index}`} className="mt-3 text-2xl font-semibold text-balance">
          {inlineNodes(line.slice(2), `h${index}`)}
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
  const selected = value.slice(start, end);
  if (!selected) return { next: value, from: start, to: end };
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
    return line.startsWith("- ") ? line : `- ${line.replace(/^\d{1,3}\. /, "").replace(/^# /, "")}`;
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
    if (!line) return headed ? line : "# ";
    if (headed) return line.startsWith("# ") ? line.slice(2) : line;
    return line.startsWith("# ") ? line : `# ${line.replace(/^- /, "").replace(/^\d{1,3}\. /, "")}`;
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
  const lines = [title.trim() || "Untitled", "", plainNoteText(body) || "(no body)", ""];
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

export function plainNoteText(value: string): string {
  return value
    .replace(/^\s*#{1,3}\s+/gm, "")
    .replace(/^\s*-\s+/gm, "")
    .replace(/^\s*\d{1,3}\.\s+/gm, "")
    .replace(/\*\*/g, "")
    .trim();
}

export function firstLine(value: string, max = 80): string {
  const line = plainNoteText(value).split("\n").map((part) => part.trim()).find(Boolean) ?? "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function previewField(field: string, value: unknown): string {
  if (field === "checklist" && Array.isArray(value)) {
    if (!value.length) return "Empty list";
    return value
      .map((item) => {
        const row = item as { text?: string };
        return row.text ?? "";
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

export type LineKind = "p" | "h1" | "h2" | "h3" | "ul" | "ol";
export type NoteLine = { kind: LineKind; text: string };

export function foldChecklist(body: string, items: { text: string }[]): string {
  const lines = items.map((item) => `- ${item.text}`);
  if (!lines.length) return body;
  if (!body.trim()) return lines.join("\n");
  const chunk = lines.join("\n");
  if (body.includes(chunk)) return body;
  return `${body.replace(/\s*$/, "")}\n${chunk}`;
}

export function parseBlocks(value: string): NoteLine[] {
  const source = value.length ? value.split("\n") : [""];
  return source.map((line) => {
    if (line.startsWith("### ")) return { kind: "h3", text: line.slice(4) };
    if (line.startsWith("## ")) return { kind: "h2", text: line.slice(3) };
    if (line.startsWith("# ")) return { kind: "h1", text: line.slice(2) };
    if (line.startsWith("- ")) return { kind: "ul", text: line.slice(2) };
    const numbered = /^(\d{1,3})\. (.*)$/.exec(line);
    if (numbered) return { kind: "ol", text: numbered[2] ?? "" };
    return { kind: "p", text: line };
  });
}

export function serializeBlocks(lines: NoteLine[]): string {
  let count = 0;
  return lines
    .map((line) => {
      if (line.kind === "h1") {
        count = 0;
        return `# ${line.text}`;
      }
      if (line.kind === "h2") {
        count = 0;
        return `## ${line.text}`;
      }
      if (line.kind === "h3") {
        count = 0;
        return `### ${line.text}`;
      }
      if (line.kind === "ul") {
        count = 0;
        return `- ${line.text}`;
      }
      if (line.kind === "ol") {
        count += 1;
        return `${count}. ${line.text}`;
      }
      count = 0;
      return line.text;
    })
    .join("\n");
}

export function visibleInline(text: string): string {
  return text.replace(/\*\*/g, "");
}

export function splitInline(text: string, visibleOffset: number): [string, string] {
  let visible = 0;
  let index = 0;
  let bold = false;
  const target = Math.max(0, visibleOffset);
  while (index < text.length && visible < target) {
    if (text.startsWith("**", index)) {
      bold = !bold;
      index += 2;
      continue;
    }
    index += 1;
    visible += 1;
  }
  let left = text.slice(0, index);
  let right = text.slice(index);
  if (bold) {
    left += "**";
    right = `**${right}`;
  }
  return [left, right];
}

export function insertInline(text: string, visibleOffset: number, extra: string): string {
  const [left, right] = splitInline(text, visibleOffset);
  return `${left}${extra}${right}`;
}

function linePrefixLength(line: string): number {
  if (line.startsWith("### ")) return 4;
  if (line.startsWith("## ")) return 3;
  if (line.startsWith("# ") || line.startsWith("- ")) return 2;
  const numbered = /^(\d{1,3})\. /.exec(line);
  return numbered ? numbered[0].length : 0;
}

function markdownToVisible(text: string, mdIndex: number): number {
  let visible = 0;
  let index = 0;
  const end = Math.min(Math.max(0, mdIndex), text.length);
  while (index < end) {
    if (text.startsWith("**", index)) {
      index += 2;
      continue;
    }
    index += 1;
    visible += 1;
  }
  return visible;
}

export function bodyRange(value: string, start: number, end: number): { line: number; start: number; end: number } {
  const lines = value.split("\n");
  let pos = 0;
  const map = (offset: number) => {
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      const lineEnd = pos + line.length;
      if (offset <= lineEnd || index === lines.length - 1) {
        const prefix = linePrefixLength(line);
        const within = Math.max(0, Math.min(offset, lineEnd) - pos);
        return { line: index, caret: markdownToVisible(line.slice(prefix), Math.max(0, within - prefix)) };
      }
      pos = lineEnd + 1;
    }
    return { line: 0, caret: 0 };
  };
  const from = map(start);
  pos = 0;
  const to = map(end);
  if (from.line !== to.line) return { line: from.line, start: from.caret, end: from.caret };
  return { line: from.line, start: Math.min(from.caret, to.caret), end: Math.max(from.caret, to.caret) };
}

export function escapeInline(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function inlineHtml(text: string): string {
  const parts = escapeInline(text).split("**");
  return parts.map((part, index) => (index % 2 === 1 ? `<strong>${part}</strong>` : part)).join("");
}

export function inlineText(root: HTMLElement): string {
  let out = "";
  let bold = "";
  const flush = () => {
    if (!bold) return;
    out += `**${bold}**`;
    bold = "";
  };
  const walk = (node: Node, isBold: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").replace(/\u200b/g, "").replace(/\n/g, "");
      if (!text) return;
      if (isBold) bold += text;
      else {
        flush();
        out += text;
      }
      return;
    }
    if (!(node instanceof HTMLElement) || node.tagName === "BR") return;
    const nextBold = isBold || node.tagName === "STRONG" || node.tagName === "B";
    node.childNodes.forEach((child) => walk(child, nextBold));
  };
  root.childNodes.forEach((node) => walk(node, false));
  flush();
  return out;
}
