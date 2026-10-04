import { Minus, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import {
  amountLabel,
  formatQty,
  parseList,
  parseMeeting,
  parseReading,
  parseRecipe,
  qtyDefault,
  qtyMin,
  qtyStep,
  serializeList,
  serializeMeeting,
  serializeReading,
  serializeRecipe,
  type ListLine,
} from "@/fieldbook/modes";

function Chip({ pressed, label, onClick }: { pressed?: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 flex-1 basis-28 items-center justify-center rounded-full px-3 text-sm font-medium ${pressed ? "bg-accent text-accent-fg" : "bg-sunken text-ink"}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function ListMode({
  seed,
  sections,
  suggestions,
  units,
  onChange,
}: {
  seed: string;
  sections: string[];
  suggestions: { label: string; section: string; qty?: number; unit?: string }[];
  units?: readonly string[];
  onChange: (next: string) => void;
}) {
  const [lines, setLines] = useState<ListLine[]>(() => parseList(seed));
  const [section, setSection] = useState(sections[0] ?? "Other");
  const [draft, setDraft] = useState("");
  const [unit, setUnit] = useState(units?.[0] ?? "");
  const [amount, setAmount] = useState("1");
  const itemRef = useRef<HTMLInputElement>(null);

  function commit(next: ListLine[]) {
    setLines(next);
    onChange(serializeList(next));
  }

  function parsedAmount() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return qtyDefault(unit);
    return Math.round(value * 100) / 100;
  }

  function add(name: string, count = parsedAmount(), into = section, withUnit = units ? unit : "", typed = false) {
    const text = name.trim();
    if (!text) return;
    const hit = lines.find((line) => !line.done && line.section === into && line.unit === withUnit && line.text.toLowerCase() === text.toLowerCase());
    if (hit) {
      commit(lines.map((line) => (line.id === hit.id ? { ...line, qty: Math.round((line.qty + count) * 100) / 100 } : line)));
    } else {
      commit([...lines, { id: crypto.randomUUID(), section: into, qty: count, unit: withUnit, text, done: false }]);
    }
    if (!typed) return;
    setDraft("");
    setAmount(formatQty(qtyDefault(unit)));
  }

  function nudge(dir: 1 | -1) {
    const step = qtyStep(unit);
    const min = qtyMin(unit);
    const next = Math.round((parsedAmount() + dir * step) * 100) / 100;
    setAmount(formatQty(Math.max(min, next)));
  }

  function pickUnit(next: string) {
    const current = parsedAmount();
    setUnit(next);
    if ((next === "g" || next === "ml") && current < 10) setAmount("100");
    else if ((next === "kg" || next === "L") && current >= 50) setAmount("1");
    else if ((next === "pcs" || next === "pack") && current >= 50) setAmount("1");
    else if ((next === "kg" || next === "L") && current < 0.5) setAmount("0.5");
    else setAmount(formatQty(Math.max(qtyMin(next), current)));
  }

  const open = lines.filter((line) => !line.done);
  const done = lines.filter((line) => line.done);
  const atMin = parsedAmount() <= qtyMin(unit);

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Section">
        {sections.map((item) => (
          <Chip key={item} label={item} pressed={section === item} onClick={() => setSection(item)} />
        ))}
      </div>

      {units?.length ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Unit">
          {units.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={unit === item}
              className={`min-h-10 min-w-11 rounded-full px-3 text-sm font-medium ${unit === item ? "bg-accent text-accent-fg" : "bg-sunken text-ink"}`}
              onClick={() => pickUnit(item)}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}

      <form
        className="mt-3 flex items-center gap-1 rounded-full bg-sunken p-1"
        onSubmit={(event) => {
          event.preventDefault();
          add(draft, parsedAmount(), section, units ? unit : "", true);
        }}
      >
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-ink disabled:opacity-40" aria-label="Decrease quantity" disabled={atMin} onClick={() => nudge(-1)}>
          <Minus className="size-4" />
        </button>
        <input
          className="w-14 shrink-0 bg-transparent text-center text-base font-medium tabular-nums text-ink outline-none"
          inputMode="decimal"
          aria-label="Quantity"
          value={amount}
          onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, "").slice(0, 6))}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            itemRef.current?.focus();
          }}
        />
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-ink" aria-label="Increase quantity" onClick={() => nudge(1)}>
          <Plus className="size-4" />
        </button>
        <input
          ref={itemRef}
          className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
          placeholder="Add an item"
          aria-label="Add an item"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-fg" aria-label="Add">
          <Plus className="size-5" />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Suggestions">
        {suggestions.map((item) => (
          <button
            key={item.label}
            type="button"
            className="inline-flex min-h-10 items-center gap-1 rounded-full bg-sunken px-3 text-sm text-ink"
            onClick={() => add(item.label, item.qty ?? parsedAmount(), item.section, item.unit ?? (units ? unit : ""))}
          >
            <Plus className="size-3.5 text-muted" aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-2 min-h-0 flex-1 overflow-y-auto pb-4">
        {open.length === 0 && done.length === 0 ? <p className="mt-6 text-sm text-muted">Nothing yet. Tap a suggestion, or type one in.</p> : null}
        {sections.map((name) => {
          const rows = open.filter((line) => line.section === name);
          if (!rows.length) return null;
          return (
            <section key={name}>
              <h2 className="mt-5 text-sm font-semibold text-muted">{name}</h2>
              {rows.map((line) => (
                <div key={line.id} className="flex items-center gap-1 border-b border-line">
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center"
                    aria-label={`Got ${line.text}`}
                    onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: true } : item)))}
                  >
                    <span className="size-6 rounded-full border-2 border-muted" />
                  </button>
                  <span className="shrink-0 tabular-nums text-muted">{amountLabel(line.qty, line.unit)}</span>
                  <span className="min-w-0 flex-1 py-3">{line.text}</span>
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center text-muted"
                    aria-label={`Remove ${line.text}`}
                    onClick={() => commit(lines.filter((item) => item.id !== line.id))}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </section>
          );
        })}
        {done.length ? (
          <section>
            <div className="mt-6 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted">Got it</h2>
              <button type="button" className="min-h-11 px-2 text-sm text-muted" onClick={() => commit(lines.filter((line) => !line.done))}>
                Clear
              </button>
            </div>
            {done.map((line) => (
              <button
                key={line.id}
                type="button"
                className="flex min-h-11 w-full items-center gap-3 border-b border-line py-2 text-left text-muted line-through"
                onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: false } : item)))}
              >
                <span className="shrink-0 tabular-nums">{amountLabel(line.qty, line.unit)}</span>
                <span className="min-w-0 flex-1">{line.text}</span>
              </button>
            ))}
          </section>
        ) : null}
      </div>
    </div>
  );
}

export function MeetingMode({ seed, onChange }: { seed: string; onChange: (next: string) => void }) {
  const [doc, setDoc] = useState(() => parseMeeting(seed));
  const [decision, setDecision] = useState("");
  const [action, setAction] = useState("");

  function commit(next: typeof doc) {
    setDoc(next);
    onChange(serializeMeeting(next));
  }

  return (
    <div className="mt-4 space-y-5">
      <label className="block">
        <span className="text-sm font-semibold text-muted">When</span>
        <input className="mt-1 h-11 w-full bg-transparent text-lg outline-none placeholder:text-muted" placeholder="Tuesday, 3pm" value={doc.when} onChange={(event) => commit({ ...doc, when: event.target.value })} />
      </label>
      <section>
        <h2 className="text-sm font-semibold text-muted">Decisions</h2>
        {doc.decisions.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-2">{line}</p>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!decision.trim()) return;
            commit({ ...doc, decisions: [...doc.decisions, decision.trim()] });
            setDecision("");
          }}
        >
          <input className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" placeholder="Add a decision" aria-label="Add a decision" value={decision} onChange={(event) => setDecision(event.target.value)} />
          <button type="submit" className="grid size-11 place-items-center rounded-full bg-accent text-accent-fg" aria-label="Add decision">
            <Plus className="size-5" />
          </button>
        </form>
      </section>
      <section>
        <h2 className="text-sm font-semibold text-muted">Actions</h2>
        {doc.actions.map((line, index) => (
          <button key={`${line.text}-${index}`} type="button" className={`flex w-full items-center gap-3 border-b border-line py-2 text-left ${line.done ? "text-muted line-through" : ""}`} onClick={() => commit({ ...doc, actions: doc.actions.map((item, at) => (at === index ? { ...item, done: !item.done } : item)) })}>
            <span className="size-6 rounded-full border border-line" />
            {line.text}
          </button>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!action.trim()) return;
            commit({ ...doc, actions: [...doc.actions, { text: action.trim(), done: false }] });
            setAction("");
          }}
        >
          <input className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" placeholder="Add an action" aria-label="Add an action" value={action} onChange={(event) => setAction(event.target.value)} />
          <button type="submit" className="grid size-11 place-items-center rounded-full bg-accent text-accent-fg" aria-label="Add action">
            <Plus className="size-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

export function RecipeMode({ seed, onChange }: { seed: string; onChange: (next: string) => void }) {
  const [doc, setDoc] = useState(() => parseRecipe(seed));
  const [ingredient, setIngredient] = useState("");
  const [step, setStep] = useState("");

  function commit(next: typeof doc) {
    setDoc(next);
    onChange(serializeRecipe(next));
  }

  return (
    <div className="mt-4 space-y-5">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-muted">Servings</span>
        <button type="button" className="grid size-10 place-items-center rounded-full bg-sunken" aria-label="Fewer servings" onClick={() => commit({ ...doc, servings: Math.max(1, doc.servings - 1) })}>
          −
        </button>
        <span className="w-6 text-center tabular-nums">{doc.servings}</span>
        <button type="button" className="grid size-10 place-items-center rounded-full bg-sunken" aria-label="More servings" onClick={() => commit({ ...doc, servings: doc.servings + 1 })}>
          +
        </button>
      </div>
      <section>
        <h2 className="text-sm font-semibold text-muted">Ingredients</h2>
        {doc.ingredients.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-2">{line}</p>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ingredient.trim()) return;
            commit({ ...doc, ingredients: [...doc.ingredients, ingredient.trim()] });
            setIngredient("");
          }}
        >
          <input className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" placeholder="2 cups flour" aria-label="Add an ingredient" value={ingredient} onChange={(event) => setIngredient(event.target.value)} />
          <button type="submit" className="grid size-11 place-items-center rounded-full bg-accent text-accent-fg" aria-label="Add ingredient">
            <Plus className="size-5" />
          </button>
        </form>
      </section>
      <section>
        <h2 className="text-sm font-semibold text-muted">Steps</h2>
        {doc.steps.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-2">
            <span className="mr-2 tabular-nums text-muted">{index + 1}.</span>
            {line}
          </p>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!step.trim()) return;
            commit({ ...doc, steps: [...doc.steps, step.trim()] });
            setStep("");
          }}
        >
          <input className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" placeholder="Next step" aria-label="Add a step" value={step} onChange={(event) => setStep(event.target.value)} />
          <button type="submit" className="grid size-11 place-items-center rounded-full bg-accent text-accent-fg" aria-label="Add step">
            <Plus className="size-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

export function ReadingMode({ seed, onChange }: { seed: string; onChange: (next: string) => void }) {
  const [doc, setDoc] = useState(() => parseReading(seed));

  function commit(next: typeof doc) {
    setDoc(next);
    onChange(serializeReading(next));
  }

  return (
    <div className="mt-4 space-y-4">
      <label className="block">
        <span className="text-sm font-semibold text-muted">Author</span>
        <input className="mt-1 h-11 w-full bg-transparent text-lg outline-none placeholder:text-muted" placeholder="Author" value={doc.author} onChange={(event) => commit({ ...doc, author: event.target.value })} />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-muted">Quote</span>
        <textarea className="mt-1 min-h-20 w-full resize-none bg-transparent text-lg outline-none placeholder:text-muted" placeholder="A line worth keeping" value={doc.quote} onChange={(event) => commit({ ...doc, quote: event.target.value })} />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-muted">Note</span>
        <textarea className="mt-1 min-h-32 w-full resize-none bg-transparent text-lg outline-none placeholder:text-muted" placeholder="What you thought" value={doc.note} onChange={(event) => commit({ ...doc, note: event.target.value })} />
      </label>
    </div>
  );
}