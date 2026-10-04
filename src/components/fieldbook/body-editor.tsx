import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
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
  kind: () => LineKind;
  heading: (level: 1 | 2 | 3) => void;
  paragraph: () => void;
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

function stripMarker(text: string): string {
  return text.replace(/^(?:#{1,3} |[-*] |\d{1,3}\. )/, "");
}

function isHeading(kind: LineKind) {
  return kind === "h1" || kind === "h2" || kind === "h3";
}

function lineClass(kind: LineKind) {
  if (kind === "h1") return "note-line note-h1";
  if (kind === "h2") return "note-line note-h2";
  if (kind === "h3") return "note-line note-h3";
  return "note-line";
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

  const brokeAt = useRef(0);

  function setKind(kind: LineKind) {
    const index = currentIndex();
    const line = linesRef.current[index];
    if (!line) return;
    const nextKind = line.kind === kind ? "p" : kind;
    if (nextKind === line.kind) return;
    const next = linesRef.current.slice();
    next[index] = { ...line, kind: nextKind, text: nextKind === "p" ? line.text : stripMarker(line.text) };
    const el = refs.current[index];
    const caret = el ? Math.min(caretOffset(el), visibleInline(next[index]?.text ?? "").length) : visibleInline(next[index]?.text ?? "").length;
    pending.current = { index, start: caret, end: caret };
    publish(next, true);
  }

  function breakLine(index: number, el: HTMLDivElement) {
    const now = Date.now();
    if (now - brokeAt.current < 40) return;
    brokeAt.current = now;
    const at = caretOffset(el);
    const line = linesRef.current[index];
    if (!line) return;
    const [left, right] = splitInline(line.text, at);
    if ((line.kind === "ul" || line.kind === "ol") && !visibleInline(line.text)) {
      const next = linesRef.current.slice();
      next[index] = { kind: "p", text: "" };
      pending.current = { index, start: 0, end: 0 };
      publish(next);
      return;
    }
    const nextKind: LineKind = isHeading(line.kind) ? "p" : line.kind;
    const next = linesRef.current.slice();
    next[index] = { ...line, text: left };
    next.splice(index + 1, 0, { kind: nextKind, text: right });
    pending.current = { index: index + 1, start: 0, end: 0 };
    publish(next);
  }

  useImperativeHandle(ref, () => ({
    focus: () => focusLine(currentIndex(), 0),
    kind: () => linesRef.current[currentIndex()]?.kind ?? "p",
    heading: (level) => setKind(level === 1 ? "h1" : level === 2 ? "h2" : "h3"),
    paragraph: () => setKind("p"),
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
    let text = inlineText(el);
    let kind = line.kind;
    if (kind === "p") {
      const marks = /^(#{1,3}) $/.exec(text);
      if (marks) {
        const level = marks[1]?.length ?? 1;
        kind = level >= 3 ? "h3" : level === 2 ? "h2" : "h1";
        text = "";
      } else if (text === "- " || text === "* ") {
        kind = "ul";
        text = "";
      } else if (/^\d{1,3}\. $/.test(text)) {
        kind = "ol";
        text = "";
      }
    }
    next[index] = { ...line, kind, text };
    if (kind !== line.kind) {
      pending.current = { index, start: 0, end: 0 };
      publish(next, true);
      return;
    }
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
      breakLine(index, el);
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
    const parsed = parseBlocks(text);
    const next = linesRef.current.slice();
    const inserted: NoteLine[] = parsed.map((part, partIndex) => {
      if (partIndex === 0) {
        return { kind: part.kind === "p" ? line.kind : part.kind, text: `${left}${part.text}` };
      }
      if (partIndex === parsed.length - 1) return { ...part, text: `${part.text}${right}` };
      return part;
    });
    next.splice(index, 1, ...inserted);
    const tail = parsed[parsed.length - 1]?.text ?? "";
    const last = index + inserted.length - 1;
    const caret = visibleInline(tail).length;
    pending.current = { index: last, start: caret, end: caret };
    publish(next);
  }

  let number = 0;
  return (
    <div
      className="mt-1 flex min-h-48 flex-1 flex-col"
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
        const spaced = isHeading(line.kind) && index > 0;
        return (
          <div key={index} className={spaced ? "mt-3 flex gap-2" : "flex gap-2"}>
            {marker ? (
              <span className="w-8 shrink-0 pt-1 text-right text-muted tabular-nums select-none" aria-hidden="true">
                {marker}
              </span>
            ) : null}
            <Line
              text={line.text}
              kind={line.kind}
              placeholder={index === 0 && lines.length === 1 && line.kind === "p" && !line.text ? "Note" : ""}
              onRef={(el) => {
                refs.current[index] = el;
              }}
              onFocus={() => {
                focusIndex.current = index;
              }}
              onInput={(el) => onLineInput(index, el)}
              onBeforeInput={(event) => {
                const input = event.nativeEvent as InputEvent;
                if (input.inputType !== "insertParagraph") return;
                event.preventDefault();
                breakLine(index, event.currentTarget);
              }}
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
  kind,
  placeholder,
  onRef,
  onFocus,
  onInput,
  onBeforeInput,
  onKeyDown,
  onPaste,
}: {
  text: string;
  kind: LineKind;
  placeholder: string;
  onRef: (el: HTMLDivElement | null) => void;
  onFocus: () => void;
  onInput: (el: HTMLDivElement) => void;
  onBeforeInput: (event: FormEvent<HTMLDivElement>) => void;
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
      className={lineClass(kind)}
      contentEditable
      role="presentation"
      spellCheck
      data-placeholder={placeholder}
      suppressContentEditableWarning
      onFocus={onFocus}
      onInput={(event) => onInput(event.currentTarget)}
      onBeforeInput={onBeforeInput}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
    />
  );
}
