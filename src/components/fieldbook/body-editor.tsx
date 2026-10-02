import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import {
  bodyRange,
  inlineHtml,
  inlineText,
  insertInline,
  parseBlocks,
  serializeBlocks,
  splitInline,
  visibleInline,
  type LineKind,
  type NoteLine,
} from "@/fieldbook/format";

export type BodyEditorHandle = {
  focus: () => void;
  heading: () => void;
  bold: () => void;
  bullets: () => void;
  numbers: () => void;
  insertText: (text: string) => void;
  selectBodyRange: (start: number, end: number) => void;
};

type Props = {
  seed: string;
  onChange: (next: string, checkpoint?: boolean) => void;
};

function caretOffset(root: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return 0;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.endContainer)) return 0;
  const pre = range.cloneRange();
  pre.selectNodeContents(root);
  pre.setEnd(range.endContainer, range.endOffset);
  return pre.toString().length;
}

function selectVisible(root: HTMLElement, start: number, end: number) {
  const range = document.createRange();
  let seen = 0;
  let startNode: Node | null = null;
  let startOff = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  const last: { node: Node; off: number } = { node: root, off: 0 };
  while (node) {
    const len = node.textContent?.length ?? 0;
    last.node = node;
    last.off = len;
    if (!startNode && seen + len >= start) {
      startNode = node;
      startOff = Math.max(0, start - seen);
    }
    if (startNode && seen + len >= end) {
      range.setStart(startNode, startOff);
      range.setEnd(node, Math.max(0, end - seen));
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      return;
    }
    seen += len;
    node = walker.nextNode();
  }
  if (startNode) {
    range.setStart(startNode, startOff);
    range.setEnd(startNode, startOff);
  } else if (root.childNodes.length === 0) {
    range.setStart(root, 0);
    range.setEnd(root, 0);
  } else {
    range.setStart(last.node, last.off);
    range.setEnd(last.node, last.off);
  }
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

function toggleBold(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.commonAncestorContainer)) return;
  if (range.collapsed) {
    document.execCommand("bold");
    return;
  }
  const host =
    range.commonAncestorContainer instanceof HTMLElement
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;
  const strong = host?.closest("strong,b");
  if (strong && el.contains(strong) && range.toString() === (strong.textContent ?? "")) {
    strong.replaceWith(document.createTextNode(strong.textContent ?? ""));
    return;
  }
  try {
    const wrap = document.createElement("strong");
    range.surroundContents(wrap);
  } catch {
    document.execCommand("bold");
  }
}

export const BodyEditor = forwardRef<BodyEditorHandle, Props>(function BodyEditor({ seed, onChange }, ref) {
  const [lines, setLines] = useState<NoteLine[]>(() => parseBlocks(seed));
  const linesRef = useRef(lines);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const focusIndex = useRef(0);
  const pending = useRef<{ index: number; start: number; end: number } | null>(null);
  linesRef.current = lines;

  function publish(next: NoteLine[], checkpoint = false) {
    const cleaned = next.length ? next : [{ kind: "p" as const, text: "" }];
    linesRef.current = cleaned;
    setLines(cleaned);
    onChange(serializeBlocks(cleaned), checkpoint);
  }

  function focusLine(index: number, start: number, end = start) {
    const safe = Math.max(0, Math.min(index, linesRef.current.length - 1));
    focusIndex.current = safe;
    const el = refs.current[safe];
    if (!el) {
      pending.current = { index: safe, start, end };
      return;
    }
    el.focus();
    const text = linesRef.current[safe]?.text ?? "";
    if (inlineText(el) !== text) el.innerHTML = inlineHtml(text);
    selectVisible(el, start, end);
    el.scrollIntoView({ block: "nearest" });
  }

  function currentIndex() {
    const active = document.activeElement;
    const found = refs.current.findIndex((el) => el === active);
    if (found >= 0) {
      focusIndex.current = found;
      return found;
    }
    return Math.max(0, Math.min(focusIndex.current, linesRef.current.length - 1));
  }

  function setKind(kind: LineKind) {
    const index = currentIndex();
    const line = linesRef.current[index];
    if (!line) return;
    const nextKind = line.kind === kind ? "p" : kind;
    const next = linesRef.current.slice();
    next[index] = { ...line, kind: nextKind };
    const el = refs.current[index];
    const caret = el ? caretOffset(el) : visibleInline(line.text).length;
    pending.current = { index, start: caret, end: caret };
    publish(next, true);
  }

  useImperativeHandle(ref, () => ({
    focus: () => focusLine(currentIndex(), 0),
    heading: () => setKind("h"),
    bold: () => {
      const index = currentIndex();
      const el = refs.current[index];
      if (!el) return;
      el.focus();
      toggleBold(el);
      const next = linesRef.current.slice();
      const line = next[index];
      if (!line) return;
      next[index] = { ...line, text: inlineText(el) };
      publish(next, true);
    },
    bullets: () => setKind("ul"),
    numbers: () => setKind("ol"),
    insertText: (text) => {
      const index = currentIndex();
      const line = linesRef.current[index];
      const el = refs.current[index];
      if (!line) return;
      const at = el && document.activeElement === el ? caretOffset(el) : visibleInline(line.text).length;
      const prev = visibleInline(line.text)[at - 1];
      const needsSpace = Boolean(text) && at > 0 && prev !== " " && prev !== "\n";
      const extra = `${needsSpace ? " " : ""}${text}`;
      const next = linesRef.current.slice();
      next[index] = { ...line, text: insertInline(line.text, at, extra) };
      const caret = at + visibleInline(extra).length;
      pending.current = { index, start: caret, end: caret };
      publish(next, true);
    },
    selectBodyRange: (start, end) => {
      const spot = bodyRange(serializeBlocks(linesRef.current), start, end);
      focusLine(spot.line, spot.start, spot.end);
    },
  }));

  useEffect(() => {
    const spot = pending.current;
    if (!spot) return;
    const el = refs.current[spot.index];
    if (!el) return;
    pending.current = null;
    el.focus();
    selectVisible(el, spot.start, spot.end);
  }, [lines]);

  function onLineInput(index: number, el: HTMLDivElement) {
    el.querySelectorAll("strong,b").forEach((node) => {
      if (!node.textContent) node.remove();
    });
    const next = linesRef.current.slice();
    const line = next[index];
    if (!line) return;
    next[index] = { ...line, text: inlineText(el) };
    linesRef.current = next;
    setLines(next);
    onChange(serializeBlocks(next));
  }

  function onLineKey(event: KeyboardEvent<HTMLDivElement>, index: number) {
    const el = event.currentTarget;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
      event.preventDefault();
      toggleBold(el);
      onLineInput(index, el);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const at = caretOffset(el);
      const line = linesRef.current[index];
      if (!line) return;
      const [left, right] = splitInline(line.text, at);
      const nextKind: LineKind = line.kind === "h" ? "p" : line.kind;
      const next = linesRef.current.slice();
      next[index] = { ...line, text: left };
      next.splice(index + 1, 0, { kind: nextKind, text: right });
      pending.current = { index: index + 1, start: 0, end: 0 };
      publish(next);
      return;
    }
    if (event.key === "Backspace" && caretOffset(el) === 0 && window.getSelection()?.isCollapsed) {
      const line = linesRef.current[index];
      if (!line) return;
      if (line.kind !== "p" && !visibleInline(line.text)) {
        event.preventDefault();
        const next = linesRef.current.slice();
        next[index] = { ...line, kind: "p" };
        pending.current = { index, start: 0, end: 0 };
        publish(next);
        return;
      }
      if (index === 0) return;
      event.preventDefault();
      const prev = linesRef.current[index - 1];
      if (!prev) return;
      const join = visibleInline(prev.text).length;
      const next = linesRef.current.slice();
      next.splice(index - 1, 2, { ...prev, text: `${prev.text}${line.text}` });
      pending.current = { index: index - 1, start: join, end: join };
      publish(next);
      return;
    }
    if (event.key === "ArrowUp" && caretOffset(el) === 0 && index > 0) {
      event.preventDefault();
      const prev = linesRef.current[index - 1];
      focusLine(index - 1, visibleInline(prev?.text ?? "").length);
    }
    if (event.key === "ArrowDown") {
      const line = linesRef.current[index];
      if (caretOffset(el) === visibleInline(line?.text ?? "").length && index < linesRef.current.length - 1) {
        event.preventDefault();
        focusLine(index + 1, 0);
      }
    }
  }

  function onLinePaste(event: ClipboardEvent<HTMLDivElement>, index: number) {
    const files = event.clipboardData.files;
    if (files.length) return;
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    event.preventDefault();
    const el = event.currentTarget;
    if (!text.includes("\n")) {
      document.execCommand("insertText", false, text);
      onLineInput(index, el);
      return;
    }
    const at = caretOffset(el);
    const line = linesRef.current[index];
    if (!line) return;
    const [left, right] = splitInline(line.text, at);
    const parts = text.replace(/\r\n/g, "\n").split("\n");
    const next = linesRef.current.slice();
    const inserted: NoteLine[] = parts.map((part, partIndex) => ({
      kind: partIndex === 0 ? line.kind : "p",
      text: partIndex === 0 ? `${left}${part}` : partIndex === parts.length - 1 ? `${part}${right}` : part,
    }));
    if (parts.length === 1) inserted[0] = { kind: line.kind, text: `${left}${parts[0] ?? ""}${right}` };
    next.splice(index, 1, ...inserted);
    const lastPart = parts[parts.length - 1] ?? "";
    const last = index + inserted.length - 1;
    const caret = visibleInline(lastPart).length;
    pending.current = { index: last, start: caret, end: caret };
    publish(next);
  }

  let number = 0;
  return (
    <div
      className="mt-1"
      role="textbox"
      aria-multiline="true"
      aria-label="Note"
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        const last = lines.length - 1;
        focusLine(last, visibleInline(lines[last]?.text ?? "").length);
      }}
    >
      {lines.map((line, index) => {
        number = line.kind === "ol" ? number + 1 : 0;
        const marker = line.kind === "ul" ? "•" : line.kind === "ol" ? `${number}.` : "";
        return (
          <div key={index} className={line.kind === "h" && index > 0 ? "mt-3 flex gap-2" : "flex gap-2"}>
            {marker ? (
              <span className="w-6 shrink-0 pt-1 text-right text-muted tabular-nums select-none" aria-hidden="true">
                {marker}
              </span>
            ) : null}
            <Line
              text={line.text}
              heading={line.kind === "h"}
              placeholder={index === 0 && lines.length === 1 && !line.text ? "Note" : ""}
              onRef={(el) => {
                refs.current[index] = el;
              }}
              onFocus={() => {
                focusIndex.current = index;
              }}
              onInput={(el) => onLineInput(index, el)}
              onKeyDown={(event) => onLineKey(event, index)}
              onPaste={(event) => onLinePaste(event, index)}
            />
          </div>
        );
      })}
    </div>
  );
});

function Line({
  text,
  heading,
  placeholder,
  onRef,
  onFocus,
  onInput,
  onKeyDown,
  onPaste,
}: {
  text: string;
  heading: boolean;
  placeholder: string;
  onRef: (el: HTMLDivElement | null) => void;
  onFocus: () => void;
  onInput: (el: HTMLDivElement) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLDivElement>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (inlineText(el) === text) return;
    el.innerHTML = inlineHtml(text);
  }, [text]);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        onRef(el);
      }}
      className={heading ? "note-line note-h" : "note-line"}
      contentEditable
      role="presentation"
      spellCheck
      data-placeholder={placeholder}
      suppressContentEditableWarning
      onFocus={onFocus}
      onInput={(event) => onInput(event.currentTarget)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
    />
  );
}
