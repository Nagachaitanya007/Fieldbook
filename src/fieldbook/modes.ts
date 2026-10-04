import type { NoteMode } from "./types";

export type ListLine = {
  id: string;
  section: string;
  qty: number;
  unit: string;
  text: string;
  done: boolean;
};

export const GROCERY_SECTIONS = ["Produce", "Dairy", "Bakery", "Pantry", "Other"];
export const PACK_SECTIONS = ["Clothes", "Documents", "Tech", "Toiletries", "Other"];
export const GROCERY_UNITS = ["pcs", "g", "kg", "ml", "L", "pack"] as const;

const UNIT_CANON: Record<string, string> = { pcs: "pcs", g: "g", kg: "kg", ml: "ml", l: "L", pack: "pack" };

export const GROCERY_CHIPS = [
  { label: "Milk", section: "Dairy", qty: 1, unit: "L" },
  { label: "Eggs", section: "Dairy", qty: 6, unit: "pcs" },
  { label: "Bread", section: "Bakery", qty: 1, unit: "pcs" },
  { label: "Bananas", section: "Produce", qty: 1, unit: "kg" },
  { label: "Rice", section: "Pantry", qty: 1, unit: "kg" },
  { label: "Onion", section: "Produce", qty: 500, unit: "g" },
];
export const PACK_CHIPS = [
  { label: "Charger", section: "Tech" },
  { label: "Passport", section: "Documents" },
  { label: "Socks", section: "Clothes" },
  { label: "Toothbrush", section: "Toiletries" },
  { label: "Meds", section: "Toiletries" },
];
export const MOODS = ["Good", "Okay", "Rough"];

export function noteMode(note: { mode?: NoteMode }): NoteMode {
  return note.mode ?? "note";
}

export function modeLabel(mode: NoteMode): string {
  if (mode === "note") return "Note";
  if (mode === "groceries") return "Groceries";
  if (mode === "packing") return "Packing";
  if (mode === "meeting") return "Meeting";
  if (mode === "recipe") return "Recipe";
  if (mode === "journal") return "Journal";
  return "Reading";
}

export function journalTitle(now = new Date()): string {
  return now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

export function formatQty(qty: number): string {
  const n = Math.round(qty * 100) / 100;
  if (!Number.isFinite(n) || n <= 0) return "1";
  return String(n);
}

export function amountLabel(qty: number, unit: string): string {
  const n = formatQty(qty);
  return unit ? `${n} ${unit}` : n;
}

export function qtyStep(unit: string): number {
  if (unit === "kg" || unit === "L") return 0.5;
  if (unit === "g" || unit === "ml") return 50;
  return 1;
}

export function qtyMin(unit: string): number {
  if (unit === "g" || unit === "ml") return 50;
  if (unit === "kg" || unit === "L") return 0.5;
  return 1;
}

export function qtyDefault(unit: string): number {
  if (unit === "g" || unit === "ml") return 100;
  return 1;
}

export function parseList(value: string): ListLine[] {
  const lines: ListLine[] = [];
  let section = "Other";
  for (const raw of value.split("\n")) {
    const heading = /^##\s+(.+)$/.exec(raw.trim());
    if (heading) {
      section = heading[1].trim() || "Other";
      continue;
    }
    const item = /^- \[([ xX])\]\s+(\d+(?:\.\d+)?)\s+(.+)$/.exec(raw.trim());
    if (!item) continue;
    const rest = item[3].trim();
    const split = /^(\S+)\s+(.+)$/.exec(rest);
    const canon = split ? UNIT_CANON[split[1].toLowerCase()] : undefined;
    lines.push({
      id: crypto.randomUUID(),
      section,
      qty: Math.max(0.01, Number(item[2]) || 1),
      unit: canon ?? "",
      text: (canon && split ? split[2] : rest).trim(),
      done: item[1].toLowerCase() === "x",
    });
  }
  return lines;
}

export function serializeList(lines: ListLine[]): string {
  const sections: string[] = [];
  for (const line of lines) {
    if (!sections.includes(line.section)) sections.push(line.section);
  }
  return sections
    .map((section) => {
      const rows = lines.filter((line) => line.section === section && line.text.trim());
      const body = rows.map((line) => `- [${line.done ? "x" : " "}] ${amountLabel(line.qty, line.unit)} ${line.text.trim()}`).join("\n");
      return body ? `## ${section}\n${body}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function openCount(body: string): number {
  return parseList(body).filter((line) => !line.done && line.text.trim()).length;
}

export type MeetingDoc = {
  when: string;
  decisions: string[];
  actions: { text: string; done: boolean }[];
};

export function parseMeeting(value: string): MeetingDoc {
  const doc: MeetingDoc = { when: "", decisions: [], actions: [] };
  let part: "none" | "decisions" | "actions" = "none";
  for (const raw of value.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("When:")) {
      doc.when = line.slice(5).trim();
      part = "none";
      continue;
    }
    if (line === "## Decisions") {
      part = "decisions";
      continue;
    }
    if (line === "## Actions") {
      part = "actions";
      continue;
    }
    if (part === "decisions" && line.startsWith("- ")) doc.decisions.push(line.slice(2).trim());
    const action = /^- \[([ xX])\]\s+(.+)$/.exec(line);
    if (part === "actions" && action) doc.actions.push({ done: action[1].toLowerCase() === "x", text: action[2].trim() });
  }
  return doc;
}

export function serializeMeeting(doc: MeetingDoc): string {
  const decisions = doc.decisions.map((line) => line.trim()).filter(Boolean);
  const actions = doc.actions.filter((line) => line.text.trim());
  const chunks = [`When: ${doc.when.trim()}`];
  if (decisions.length) chunks.push(`## Decisions\n${decisions.map((line) => `- ${line}`).join("\n")}`);
  if (actions.length) chunks.push(`## Actions\n${actions.map((line) => `- [${line.done ? "x" : " "}] ${line.text.trim()}`).join("\n")}`);
  return chunks.join("\n\n");
}

export type RecipeDoc = { servings: number; ingredients: string[]; steps: string[] };

export function parseRecipe(value: string): RecipeDoc {
  const doc: RecipeDoc = { servings: 2, ingredients: [], steps: [] };
  let part: "none" | "ingredients" | "steps" = "none";
  for (const raw of value.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const servings = /^Servings:\s+(\d+)/.exec(line);
    if (servings) {
      doc.servings = Math.max(1, Number(servings[1]) || 1);
      part = "none";
      continue;
    }
    if (line === "## Ingredients") {
      part = "ingredients";
      continue;
    }
    if (line === "## Steps") {
      part = "steps";
      continue;
    }
    if (part === "ingredients" && line.startsWith("- ")) doc.ingredients.push(line.slice(2).trim());
    const step = /^\d+\.\s+(.+)$/.exec(line);
    if (part === "steps" && step) doc.steps.push(step[1].trim());
  }
  return doc;
}

export function serializeRecipe(doc: RecipeDoc): string {
  const ingredients = doc.ingredients.map((line) => line.trim()).filter(Boolean);
  const steps = doc.steps.map((line) => line.trim()).filter(Boolean);
  const chunks = [`Servings: ${Math.max(1, doc.servings)}`];
  if (ingredients.length) chunks.push(`## Ingredients\n${ingredients.map((line) => `- ${line}`).join("\n")}`);
  if (steps.length) chunks.push(`## Steps\n${steps.map((line, index) => `${index + 1}. ${line}`).join("\n")}`);
  return chunks.join("\n\n");
}

export type ReadingDoc = { author: string; quote: string; note: string };

export function parseReading(value: string): ReadingDoc {
  const doc: ReadingDoc = { author: "", quote: "", note: "" };
  const lines = value.split("\n");
  let noteAt = -1;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.startsWith("Author:")) doc.author = line.slice(7).trim();
    else if (line.startsWith("Quote:")) doc.quote = line.slice(6).trim();
    else if (line.trim() === "## Note") noteAt = index + 1;
  }
  if (noteAt >= 0) doc.note = lines.slice(noteAt).join("\n").trim();
  return doc;
}

export function serializeReading(doc: ReadingDoc): string {
  const chunks = [`Author: ${doc.author.trim()}`, `Quote: ${doc.quote.trim()}`];
  if (doc.note.trim()) chunks.push(`## Note\n${doc.note.trim()}`);
  return chunks.join("\n\n");
}
