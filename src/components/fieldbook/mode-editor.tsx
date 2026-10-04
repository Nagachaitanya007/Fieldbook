import { type ReactNode, type RefObject, useRef, useState } from "react";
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

function TextChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-x-4" role="group" aria-label={label}>
      {options.map((item) => {
        const on = value === item;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={on}
            className={`min-h-11 text-sm ${on ? "font-semibold text-ink underline decoration-line decoration-2 underline-offset-8" : "text-muted"}`}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

function AddLine({
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
  extra,
  inputRef,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  extra?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <form
      className="flex items-center gap-1 border-b border-line"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {extra}
      <input
        className="h-12 min-w-0 flex-1 bg-transparent text-lg text-ink outline-none placeholder:text-muted"
        placeholder={placeholder}
        aria-label={label}
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="submit" className="min-h-12 shrink-0 px-1 text-sm text-muted disabled:opacity-40" disabled={!value.trim()}>
        Add
      </button>
    </form>
  );
}

function Mark({ done }: { done?: boolean }) {
  return (
    <span className="grid size-4 place-items-center rounded-full border border-muted" aria-hidden="true">
      {done ? <span className="size-2 rounded-full bg-muted" /> : null}
    </span>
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
    <div className="mt-5 flex min-h-0 flex-1 flex-col">
      <TextChoice label="Section" options={sections} value={section} onChange={setSection} />
      {units?.length ? <div className="mt-1"><TextChoice label="Unit" options={units} value={unit} onChange={pickUnit} /></div> : null}

      <div className="mt-3">
        <AddLine
          label="Add an item"
          placeholder="Add an item"
          value={draft}
          onChange={setDraft}
          onSubmit={() => add(draft, parsedAmount(), section, units ? unit : "", true)}
          inputRef={itemRef}
          extra={
            <div className="flex shrink-0 items-center">
              <button type="button" className="grid size-11 place-items-center text-lg text-muted disabled:opacity-40" aria-label="Decrease quantity" disabled={atMin} onClick={() => nudge(-1)}>
                −
              </button>
              <input
                className="w-12 bg-transparent text-center text-lg tabular-nums text-ink outline-none"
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
              <button type="button" className="grid size-11 place-items-center text-lg text-muted" aria-label="Increase quantity" onClick={() => nudge(1)}>
                +
              </button>
            </div>
          }
        />
      </div>

      <div className="mt-1 flex flex-wrap gap-x-4" role="group" aria-label="Suggestions">
        {suggestions.map((item) => (
          <button
            key={item.label}
            type="button"
            className="min-h-11 text-sm text-muted"
            onClick={() => add(item.label, item.qty ?? parsedAmount(), item.section, item.unit ?? (units ? unit : ""))}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto pb-4">
        {open.length === 0 && done.length === 0 ? <p className="mt-6 text-lg text-muted">Nothing yet.</p> : null}
        {sections.map((name) => {
          const rows = open.filter((line) => line.section === name);
          if (!rows.length) return null;
          return (
            <section key={name}>
              <h2 className="mt-6 text-sm text-muted">{name}</h2>
              {rows.map((line) => (
                <div key={line.id} className="flex items-center border-b border-line">
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center"
                    aria-label={`Got ${line.text}`}
                    onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: true } : item)))}
                  >
                    <Mark />
                  </button>
                  <span className="w-16 shrink-0 text-sm tabular-nums text-muted">{amountLabel(line.qty, line.unit)}</span>
                  <span className="min-w-0 flex-1 py-2 text-lg">{line.text}</span>
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center text-lg text-muted"
                    aria-label={`Remove ${line.text}`}
                    onClick={() => commit(lines.filter((item) => item.id !== line.id))}
                  >
                    ×
                  </button>
                </div>
              ))}
            </section>
          );
        })}
        {done.length ? (
          <section>
            <div className="mt-6 flex items-center justify-between">
              <h2 className="text-sm text-muted">Got it</h2>
              <button type="button" className="min-h-11 px-1 text-sm text-muted" onClick={() => commit(lines.filter((line) => !line.done))}>
                Clear
              </button>
            </div>
            {done.map((line) => (
              <button
                key={line.id}
                type="button"
                className="flex min-h-12 w-full items-center border-b border-line text-left text-lg text-muted line-through"
                onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: false } : item)))}
              >
                <span className="grid size-11 shrink-0 place-items-center">
                  <Mark done />
                </span>
                <span className="w-16 shrink-0 text-sm tabular-nums">{amountLabel(line.qty, line.unit)}</span>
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
    <div className="mt-5 space-y-6">
      <label className="block">
        <span className="text-sm text-muted">When</span>
        <input
          className="mt-1 h-12 w-full border-b border-line bg-transparent text-lg outline-none placeholder:text-muted"
          placeholder="Tuesday, 3pm"
          value={doc.when}
          onChange={(event) => commit({ ...doc, when: event.target.value })}
        />
      </label>
      <section>
        <h2 className="text-sm text-muted">Decisions</h2>
        {doc.decisions.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-3 text-lg">
            {line}
          </p>
        ))}
        <AddLine label="Add a decision" placeholder="Add a decision" value={decision} onChange={setDecision} onSubmit={() => {
          if (!decision.trim()) return;
          commit({ ...doc, decisions: [...doc.decisions, decision.trim()] });
          setDecision("");
        }} />
      </section>
      <section>
        <h2 className="text-sm text-muted">Actions</h2>
        {doc.actions.map((line, index) => (
          <button
            key={`${line.text}-${index}`}
            type="button"
            className={`flex min-h-12 w-full items-center gap-3 border-b border-line text-left text-lg ${line.done ? "text-muted line-through" : ""}`}
            onClick={() => commit({ ...doc, actions: doc.actions.map((item, at) => (at === index ? { ...item, done: !item.done } : item)) })}
          >
            <Mark done={line.done} />
            {line.text}
          </button>
        ))}
        <AddLine label="Add an action" placeholder="Add an action" value={action} onChange={setAction} onSubmit={() => {
          if (!action.trim()) return;
          commit({ ...doc, actions: [...doc.actions, { text: action.trim(), done: false }] });
          setAction("");
        }} />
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
    <div className="mt-5 space-y-6">
      <div className="flex items-center gap-1 text-lg">
        <span className="mr-2 text-sm text-muted">Servings</span>
        <button type="button" className="grid size-11 place-items-center text-muted" aria-label="Fewer servings" onClick={() => commit({ ...doc, servings: Math.max(1, doc.servings - 1) })}>
          −
        </button>
        <span className="w-8 text-center tabular-nums">{doc.servings}</span>
        <button type="button" className="grid size-11 place-items-center text-muted" aria-label="More servings" onClick={() => commit({ ...doc, servings: doc.servings + 1 })}>
          +
        </button>
      </div>
      <section>
        <h2 className="text-sm text-muted">Ingredients</h2>
        {doc.ingredients.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-3 text-lg">
            {line}
          </p>
        ))}
        <AddLine label="Add an ingredient" placeholder="2 cups flour" value={ingredient} onChange={setIngredient} onSubmit={() => {
          if (!ingredient.trim()) return;
          commit({ ...doc, ingredients: [...doc.ingredients, ingredient.trim()] });
          setIngredient("");
        }} />
      </section>
      <section>
        <h2 className="text-sm text-muted">Steps</h2>
        {doc.steps.map((line, index) => (
          <p key={`${line}-${index}`} className="border-b border-line py-3 text-lg">
            <span className="mr-2 tabular-nums text-muted">{index + 1}.</span>
            {line}
          </p>
        ))}
        <AddLine label="Add a step" placeholder="Next step" value={step} onChange={setStep} onSubmit={() => {
          if (!step.trim()) return;
          commit({ ...doc, steps: [...doc.steps, step.trim()] });
          setStep("");
        }} />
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
    <div className="mt-5 space-y-5">
      <label className="block">
        <span className="text-sm text-muted">Author</span>
        <input
          className="mt-1 h-12 w-full border-b border-line bg-transparent text-lg outline-none placeholder:text-muted"
          placeholder="Author"
          value={doc.author}
          onChange={(event) => commit({ ...doc, author: event.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-sm text-muted">Quote</span>
        <textarea
          className="mt-1 min-h-20 w-full resize-none bg-transparent text-lg leading-relaxed outline-none placeholder:text-muted"
          placeholder="A line worth keeping"
          value={doc.quote}
          onChange={(event) => commit({ ...doc, quote: event.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-sm text-muted">Note</span>
        <textarea
          className="mt-1 min-h-32 w-full resize-none bg-transparent text-lg leading-relaxed outline-none placeholder:text-muted"
          placeholder="What you thought"
          value={doc.note}
          onChange={(event) => commit({ ...doc, note: event.target.value })}
        />
      </label>
    </div>
  );
}
