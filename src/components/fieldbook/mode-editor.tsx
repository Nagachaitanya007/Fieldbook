import { useState } from "react";
import {
  amountLabel,
  formatQty,
  parseList,
  parseMeeting,
  parseReading,
  parseRecipe,
  qtyDefault,
  qtyMin,
  serializeList,
  serializeMeeting,
  serializeReading,
  serializeRecipe,
  type ListLine,
} from "@/fieldbook/modes";

const field = "min-w-0 bg-transparent text-lg text-ink outline-none placeholder:text-muted";
const quiet = "text-sm text-muted";

function Mark({ done }: { done?: boolean }) {
  return (
    <span className="grid size-4 place-items-center rounded-full border border-muted" aria-hidden="true">
      {done ? <span className="size-2 rounded-full bg-muted" /> : null}
    </span>
  );
}

function WordSelect({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (next: string) => void }) {
  return (
    <label className="inline-flex h-12 shrink-0 items-center">
      <span className="sr-only">{label}</span>
      <select className="appearance-none bg-transparent pr-1 text-sm text-muted outline-none" value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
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
  const [writing, setWriting] = useState(false);
  const [showDone, setShowDone] = useState(false);

  function commit(next: ListLine[]) {
    setLines(next);
    onChange(serializeList(next));
  }

  function parsedAmount() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return qtyDefault(unit);
    return Math.round(value * 100) / 100;
  }

  function add(name: string, count = parsedAmount(), into = section, withUnit = units ? unit : "") {
    const text = name.trim();
    if (!text) return;
    const hit = lines.find((line) => !line.done && line.section === into && line.unit === withUnit && line.text.toLowerCase() === text.toLowerCase());
    if (hit) {
      commit(lines.map((line) => (line.id === hit.id ? { ...line, qty: Math.round((line.qty + count) * 100) / 100 } : line)));
    } else {
      commit([...lines, { id: crypto.randomUUID(), section: into, qty: count, unit: withUnit, text, done: false }]);
    }
    setDraft("");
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

  return (
    <div className="mt-4">
      {sections.map((name) => {
        const rows = open.filter((line) => line.section === name);
        if (!rows.length) return null;
        return (
          <section key={name}>
            <h2 className={`mt-5 first:mt-0 ${quiet}`}>{name}</h2>
            {rows.map((line) => (
              <div key={line.id} className="flex items-center">
                <button
                  type="button"
                  className="grid size-11 shrink-0 place-items-center"
                  aria-label={`Got ${line.text}`}
                  onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: true } : item)))}
                >
                  <Mark />
                </button>
                {line.unit || line.qty !== 1 ? <span className="w-16 shrink-0 text-sm tabular-nums text-muted">{amountLabel(line.qty, line.unit)}</span> : null}
                <span className="min-w-0 flex-1 py-1 text-lg">{line.text}</span>
                <button type="button" className="grid size-11 shrink-0 place-items-center text-lg text-muted" aria-label={`Remove ${line.text}`} onClick={() => commit(lines.filter((item) => item.id !== line.id))}>
                  ×
                </button>
              </div>
            ))}
          </section>
        );
      })}
      {done.length ? (
        <div className="mt-4">
          <button type="button" className={`min-h-11 ${quiet}`} aria-expanded={showDone} onClick={() => setShowDone((value) => !value)}>
            {showDone ? "Hide" : "Got it"} · {done.length}
          </button>
          {showDone
            ? done.map((line) => (
                <button
                  key={line.id}
                  type="button"
                  className="flex min-h-12 w-full items-center text-left text-lg text-muted line-through"
                  onClick={() => commit(lines.map((item) => (item.id === line.id ? { ...item, done: false } : item)))}
                >
                  <span className="grid size-11 shrink-0 place-items-center">
                    <Mark done />
                  </span>
                  {line.unit || line.qty !== 1 ? <span className="w-16 shrink-0 text-sm tabular-nums">{amountLabel(line.qty, line.unit)}</span> : null}
                  <span className="min-w-0 flex-1">{line.text}</span>
                </button>
              ))
            : null}
        </div>
      ) : null}

      <form
        className="mt-2 flex items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          add(draft);
        }}
      >
        <WordSelect label="Section" value={section} options={sections} onChange={setSection} />
        {units?.length ? (
          <>
            <input
              className="w-10 bg-transparent text-center text-base tabular-nums text-ink outline-none"
              inputMode="decimal"
              aria-label="Quantity"
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, "").slice(0, 6))}
            />
            <WordSelect label="Unit" value={unit} options={units} onChange={pickUnit} />
          </>
        ) : null}
        <input
          className={`h-12 min-w-0 flex-1 ${field}`}
          placeholder="Add an item"
          aria-label="Add an item"
          enterKeyHint="done"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
        />
      </form>
      {writing ? (
        <div className="flex flex-wrap" role="group" aria-label="Suggestions">
          {suggestions.map((item) => (
            <button
              key={item.label}
              type="button"
              className="min-h-11 pr-4 text-sm text-muted"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(item.label, item.qty ?? parsedAmount(), item.section, item.unit ?? (units ? unit : ""))}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PlainAdd({ label, value, onChange, onSubmit }: { label: string; value: string; onChange: (next: string) => void; onSubmit: () => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input className={`h-12 w-full ${field}`} placeholder={label} aria-label={label} enterKeyHint="done" value={value} onChange={(event) => onChange(event.target.value)} />
    </form>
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
    <div className="mt-6 space-y-8">
      <input className={`h-12 w-full ${field}`} placeholder="When" aria-label="When" value={doc.when} onChange={(event) => commit({ ...doc, when: event.target.value })} />
      <section>
        <h2 className={quiet}>Decisions</h2>
        {doc.decisions.map((line, index) => (
          <p key={`${line}-${index}`} className="py-2 text-lg">
            {line}
          </p>
        ))}
        <PlainAdd
          label="Add a decision"
          value={decision}
          onChange={setDecision}
          onSubmit={() => {
            if (!decision.trim()) return;
            commit({ ...doc, decisions: [...doc.decisions, decision.trim()] });
            setDecision("");
          }}
        />
      </section>
      <section>
        <h2 className={quiet}>Actions</h2>
        {doc.actions.map((line, index) => (
          <button
            key={`${line.text}-${index}`}
            type="button"
            className={`flex min-h-12 w-full items-center gap-3 text-left text-lg ${line.done ? "text-muted line-through" : ""}`}
            onClick={() => commit({ ...doc, actions: doc.actions.map((item, at) => (at === index ? { ...item, done: !item.done } : item)) })}
          >
            <Mark done={line.done} />
            {line.text}
          </button>
        ))}
        <PlainAdd
          label="Add an action"
          value={action}
          onChange={setAction}
          onSubmit={() => {
            if (!action.trim()) return;
            commit({ ...doc, actions: [...doc.actions, { text: action.trim(), done: false }] });
            setAction("");
          }}
        />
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
    <div className="mt-6 space-y-8">
      <div className="flex items-center gap-1 text-lg">
        <span className={quiet}>Serves</span>
        <button type="button" className="grid size-11 place-items-center text-muted" aria-label="Fewer servings" onClick={() => commit({ ...doc, servings: Math.max(1, doc.servings - 1) })}>
          −
        </button>
        <span className="w-6 text-center tabular-nums">{doc.servings}</span>
        <button type="button" className="grid size-11 place-items-center text-muted" aria-label="More servings" onClick={() => commit({ ...doc, servings: doc.servings + 1 })}>
          +
        </button>
      </div>
      <section>
        <h2 className={quiet}>Ingredients</h2>
        {doc.ingredients.map((line, index) => (
          <p key={`${line}-${index}`} className="py-2 text-lg">
            {line}
          </p>
        ))}
        <PlainAdd
          label="Add an ingredient"
          value={ingredient}
          onChange={setIngredient}
          onSubmit={() => {
            if (!ingredient.trim()) return;
            commit({ ...doc, ingredients: [...doc.ingredients, ingredient.trim()] });
            setIngredient("");
          }}
        />
      </section>
      <section>
        <h2 className={quiet}>Steps</h2>
        {doc.steps.map((line, index) => (
          <p key={`${line}-${index}`} className="py-2 text-lg">
            <span className="mr-2 tabular-nums text-muted">{index + 1}.</span>
            {line}
          </p>
        ))}
        <PlainAdd
          label="Next step"
          value={step}
          onChange={setStep}
          onSubmit={() => {
            if (!step.trim()) return;
            commit({ ...doc, steps: [...doc.steps, step.trim()] });
            setStep("");
          }}
        />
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
    <div className="mt-4 space-y-2">
      <input className={`h-12 w-full ${field}`} placeholder="Author" aria-label="Author" value={doc.author} onChange={(event) => commit({ ...doc, author: event.target.value })} />
      <textarea className={`min-h-24 w-full resize-none ${field} leading-relaxed italic`} placeholder="A line worth keeping" aria-label="Quote" value={doc.quote} onChange={(event) => commit({ ...doc, quote: event.target.value })} />
      <textarea className={`min-h-40 w-full resize-none ${field} leading-relaxed`} placeholder="What you thought" aria-label="Note" value={doc.note} onChange={(event) => commit({ ...doc, note: event.target.value })} />
    </div>
  );
}
