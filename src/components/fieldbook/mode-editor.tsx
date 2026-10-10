import { Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
  soundLabel,
  reminderWhenLabel,
  type ListLine,
  type ReminderSound,
} from "@/fieldbook/modes";
import { enableReminders, nextHourStamp, pickReminderSound, previewReminder, primeAlarmAudio, splitStamp, stampFromFields } from "@/fieldbook/reminders";
import { inPhoneApp } from "@/fieldbook/save-file";
import { useFieldbook } from "@/fieldbook/store";

const quiet = "text-sm text-muted";

function Mark({ done }: { done?: boolean }) {
  return (
    <span className={`grid size-5 shrink-0 place-items-center rounded-full border ${done ? "border-accent bg-accent" : "border-muted"}`} aria-hidden="true">
      {done ? <span className="size-2 rounded-full bg-accent-fg" /> : null}
    </span>
  );
}

function PillSelect({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (next: string) => void }) {
  return (
    <label className="inline-flex h-11 items-center rounded-lg bg-card px-2.5">
      <span className="sr-only">{label}</span>
      <select className="bg-transparent text-sm text-ink outline-none" value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
}

function focusSoon(node: HTMLInputElement | null) {
  if (!node) return;
  node.focus();
  window.setTimeout(() => node.focus(), 40);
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
  const [showDone, setShowDone] = useState(false);
  const linesRef = useRef(lines);
  const itemRef = useRef<HTMLInputElement>(null);
  linesRef.current = lines;

  function update(mutator: (prev: ListLine[]) => ListLine[]) {
    const next = mutator(linesRef.current);
    linesRef.current = next;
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
    update((prev) => {
      const hit = prev.find((line) => !line.done && line.section === into && line.unit === withUnit && line.text.toLowerCase() === text.toLowerCase());
      if (hit) {
        return prev.map((line) => (line.id === hit.id ? { ...line, qty: Math.round((line.qty + count) * 100) / 100 } : line));
      }
      return [...prev, { id: crypto.randomUUID(), section: into, qty: count, unit: withUnit, text, done: false }];
    });
    setDraft("");
    focusSoon(itemRef.current);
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

  function bump(dir: -1 | 1) {
    const step = qtyStep(unit);
    const next = Math.round((parsedAmount() + dir * step) * 100) / 100;
    setAmount(formatQty(Math.max(qtyMin(unit), next)));
  }

  const open = lines.filter((line) => !line.done);
  const done = lines.filter((line) => line.done);
  const offered = suggestions.filter((item) => !open.some((line) => line.text.toLowerCase() === item.label.toLowerCase()));

  return (
    <div className="mt-5">
      <div className="rounded-xl bg-sunken p-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add(draft);
          }}
        >
          <div className="flex items-center gap-2">
            <input
              ref={itemRef}
              className="h-12 min-w-0 flex-1 rounded-lg bg-card px-3 text-base text-ink outline-none placeholder:text-muted"
              placeholder="Add an item"
              aria-label="Add an item"
              enterKeyHint="done"
              autoComplete="off"
              autoCorrect="off"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" className={`h-12 shrink-0 rounded-lg px-4 text-sm font-semibold ${draft.trim() ? "bg-accent text-accent-fg" : "bg-card text-muted"}`} disabled={!draft.trim()}>
              Add
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {units?.length ? (
              <div className="flex items-center rounded-lg bg-card">
                <button type="button" className="grid size-11 place-items-center text-ink" aria-label="Less" onClick={() => bump(-1)}>
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <input
                  className="w-12 bg-transparent text-center text-base tabular-nums text-ink outline-none"
                  inputMode="decimal"
                  aria-label="Quantity"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, "").slice(0, 6))}
                />
                <button type="button" className="grid size-11 place-items-center text-ink" aria-label="More" onClick={() => bump(1)}>
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
            {units?.length ? <PillSelect label="Unit" value={unit} options={units} onChange={pickUnit} /> : null}
            <PillSelect label="Section" value={section} options={sections} onChange={setSection} />
          </div>
        </form>
        {offered.length ? (
          <div className="chip-row mt-3" role="group" aria-label="Suggestions">
            {offered.map((item) => (
              <button
                key={item.label}
                type="button"
                className="h-9 shrink-0 rounded-full bg-card px-3 text-sm text-ink"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(item.label, item.qty ?? parsedAmount(), item.section, item.unit ?? (units ? unit : ""))}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {open.length ? (
        sections.map((name) => {
          const rows = open.filter((line) => line.section === name);
          if (!rows.length) return null;
          return (
            <section key={name} className="mt-6">
              <h2 className={quiet}>{name}</h2>
              <ul className="mt-1">
                {rows.map((line) => {
                  const amountText = line.unit || line.qty !== 1 ? amountLabel(line.qty, line.unit) : "";
                  return (
                    <li key={line.id} className="flex items-center">
                      <button
                        type="button"
                        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left"
                        aria-label={`Got ${line.text}`}
                        onClick={() => update((prev) => prev.map((item) => (item.id === line.id ? { ...item, done: true } : item)))}
                      >
                        <Mark />
                        <span className="min-w-0 flex-1 text-lg">{line.text}</span>
                        {amountText ? <span className="shrink-0 text-sm tabular-nums text-muted">{amountText}</span> : null}
                      </button>
                      <button
                        type="button"
                        className="grid size-11 shrink-0 place-items-center text-muted"
                        aria-label={`Remove ${line.text}`}
                        onClick={() => update((prev) => prev.filter((item) => item.id !== line.id))}
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      ) : (
        <p className="mt-6 text-muted">Nothing on this list yet.</p>
      )}

      {done.length ? (
        <div className="mt-6">
          <button type="button" className={`min-h-11 ${quiet}`} aria-expanded={showDone} onClick={() => setShowDone((value) => !value)}>
            {showDone ? "Hide" : "Got it"} · {done.length}
          </button>
          {showDone ? (
            <ul>
              {done.map((line) => {
                const amountText = line.unit || line.qty !== 1 ? amountLabel(line.qty, line.unit) : "";
                return (
                  <li key={line.id}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center gap-3 text-left text-lg text-muted line-through"
                      onClick={() => update((prev) => prev.map((item) => (item.id === line.id ? { ...item, done: false } : item)))}
                    >
                      <Mark done />
                      <span className="min-w-0 flex-1">{line.text}</span>
                      {amountText ? <span className="shrink-0 text-sm tabular-nums no-underline">{amountText}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function AddField({ label, value, onChange, onSubmit }: { label: string; value: string; onChange: (next: string) => void; onSubmit: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form
      className="mt-2 flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
        focusSoon(ref.current);
      }}
    >
      <input
        ref={ref}
        className="h-12 min-w-0 flex-1 rounded-lg bg-sunken px-3 text-base text-ink outline-none placeholder:text-muted"
        placeholder={label}
        aria-label={label}
        enterKeyHint="done"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="submit" className={`h-12 shrink-0 rounded-lg px-4 text-sm font-semibold ${value.trim() ? "bg-accent text-accent-fg" : "bg-card text-muted"}`} disabled={!value.trim()}>
        Add
      </button>
    </form>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="grid size-11 shrink-0 place-items-center text-muted" aria-label={label} onClick={onClick}>
      <X className="size-4" aria-hidden="true" />
    </button>
  );
}

export function MeetingMode({ seed, onChange }: { seed: string; onChange: (next: string) => void }) {
  const setBanner = useFieldbook((state) => state.setBanner);
  const [doc, setDoc] = useState(() => parseMeeting(seed));
  const [decision, setDecision] = useState("");
  const [action, setAction] = useState("");
  const [date, setDate] = useState(() => {
    const reminder = parseMeeting(seed).reminder;
    return reminder ? splitStamp(reminder.at).date : nextHourStamp().date;
  });
  const [time, setTime] = useState(() => {
    const reminder = parseMeeting(seed).reminder;
    return reminder ? splitStamp(reminder.at).time : nextHourStamp().time;
  });
  const [sound, setSound] = useState<ReminderSound>(() => parseMeeting(seed).reminder?.sound ?? "soothe");
  const [customUri, setCustomUri] = useState(() => {
    const reminder = parseMeeting(seed).reminder;
    return reminder?.sound === "custom" ? reminder.uri : "";
  });
  const [customName, setCustomName] = useState(() => {
    const reminder = parseMeeting(seed).reminder;
    return reminder?.sound === "custom" ? reminder.name : "";
  });
  const [phone, setPhone] = useState(false);
  const docRef = useRef(doc);
  docRef.current = doc;

  useEffect(() => {
    setPhone(inPhoneApp());
  }, []);

  function commit(next: typeof doc) {
    docRef.current = next;
    setDoc(next);
    onChange(serializeMeeting(next));
  }

  async function setReminder() {
    const at = stampFromFields(date, time);
    if (at == null || at <= Date.now()) {
      setBanner("That time has already passed.");
      return;
    }
    if (sound === "custom" && !customUri) {
      setBanner("Choose a sound first.");
      return;
    }
    const allowed = await enableReminders();
    primeAlarmAudio();
    commit({
      ...docRef.current,
      reminder: {
        at,
        sound,
        uri: sound === "custom" ? customUri : "",
        name: sound === "custom" ? customName : soundLabel(sound),
      },
    });
    if (!allowed) setBanner("Reminder saved. Allow notifications to hear it when Fieldbook is in the background.");
  }

  async function chooseSound() {
    const picked = await pickReminderSound(customUri);
    if (!picked) return;
    setSound("custom");
    setCustomUri(picked.uri);
    setCustomName(picked.name);
  }

  const saved = doc.reminder;

  return (
    <div className="mt-5">
      <label className="block">
        <span className={quiet}>When</span>
        <input
          className="mt-1 h-12 w-full rounded-lg bg-sunken px-3 text-lg text-ink outline-none placeholder:text-muted"
          placeholder="Thursday, 3pm"
          aria-label="When"
          value={doc.when}
          onChange={(event) => commit({ ...docRef.current, when: event.target.value })}
        />
      </label>
      <section className="mt-8">
        <h2 className={quiet}>Reminder</h2>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
          <input
            type="date"
            className="h-12 min-w-0 rounded-lg bg-sunken px-3 text-base text-ink outline-none"
            aria-label="Reminder date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <input
            type="time"
            className="h-12 min-w-0 rounded-lg bg-sunken px-3 text-base text-ink outline-none"
            aria-label="Reminder time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </div>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <select
            className="h-12 min-w-0 rounded-lg bg-sunken px-3 text-base text-ink outline-none"
            aria-label="Reminder sound"
            value={sound}
            onChange={(event) => setSound(event.target.value as ReminderSound)}
          >
            <option value="soothe">Soothing</option>
            <option value="garden">Garden</option>
            {phone || sound === "system" ? <option value="system">Phone sound</option> : null}
            {customName || sound === "custom" ? <option value="custom">{customName || "Chosen sound"}</option> : null}
          </select>
          <button type="button" className="h-12 rounded-lg bg-card px-4 text-sm font-semibold text-ink" onClick={() => void previewReminder(sound, customUri)}>
            Play
          </button>
        </div>
        {phone ? (
          <button type="button" className="mt-2 h-12 w-full rounded-lg bg-card text-sm font-semibold text-ink" onClick={() => void chooseSound()}>
            Choose a sound
          </button>
        ) : null}
        {saved ? (
          <p className="mt-3 flex items-center justify-between gap-3 text-sm text-muted">
            <span className="min-w-0">
              Rings {reminderWhenLabel(saved.at)} · {soundLabel(saved.sound, saved.name)}
            </span>
            <button type="button" className="min-h-11 shrink-0 px-2 font-medium text-ink" onClick={() => commit({ ...docRef.current, reminder: null })}>
              Clear
            </button>
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">Soothing and Garden are built in. On the phone you can also pick a sound you already have.</p>
        )}
        <button
          type="button"
          className={`mt-3 h-12 w-full rounded-lg text-sm font-semibold ${date && time ? "bg-accent text-accent-fg" : "bg-card text-muted"}`}
          disabled={!date || !time}
          onClick={() => void setReminder()}
        >
          {saved ? "Update reminder" : "Set reminder"}
        </button>
      </section>
      <section className="mt-8">
        <h2 className={quiet}>Decisions</h2>
        <ul className="mt-1">
          {doc.decisions.map((line, index) => (
            <li key={`${line}-${index}`} className="flex items-center">
              <p className="min-w-0 flex-1 py-2 text-lg">{line}</p>
              <RemoveButton label={`Remove ${line}`} onClick={() => commit({ ...docRef.current, decisions: docRef.current.decisions.filter((_, at) => at !== index) })} />
            </li>
          ))}
        </ul>
        <AddField
          label="Add a decision"
          value={decision}
          onChange={setDecision}
          onSubmit={() => {
            const text = decision.trim();
            if (!text) return;
            commit({ ...docRef.current, decisions: [...docRef.current.decisions, text] });
            setDecision("");
          }}
        />
      </section>
      <section className="mt-8">
        <h2 className={quiet}>Actions</h2>
        <ul className="mt-1">
          {doc.actions.map((line, index) => (
            <li key={`${line.text}-${index}`} className="flex items-center">
              <button
                type="button"
                className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left text-lg ${line.done ? "text-muted line-through" : ""}`}
                onClick={() => commit({ ...docRef.current, actions: docRef.current.actions.map((item, at) => (at === index ? { ...item, done: !item.done } : item)) })}
              >
                <Mark done={line.done} />
                <span className="min-w-0 flex-1">{line.text}</span>
              </button>
              <RemoveButton label={`Remove ${line.text}`} onClick={() => commit({ ...docRef.current, actions: docRef.current.actions.filter((_, at) => at !== index) })} />
            </li>
          ))}
        </ul>
        <AddField
          label="Add an action"
          value={action}
          onChange={setAction}
          onSubmit={() => {
            const text = action.trim();
            if (!text) return;
            commit({ ...docRef.current, actions: [...docRef.current.actions, { text, done: false }] });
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
  const docRef = useRef(doc);
  docRef.current = doc;

  function commit(next: typeof doc) {
    docRef.current = next;
    setDoc(next);
    onChange(serializeRecipe(next));
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-2">
        <span className={quiet}>Serves</span>
        <div className="flex items-center rounded-lg bg-sunken">
          <button type="button" className="grid size-11 place-items-center" aria-label="Fewer servings" onClick={() => commit({ ...docRef.current, servings: Math.max(1, docRef.current.servings - 1) })}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="w-8 text-center text-lg tabular-nums">{doc.servings}</span>
          <button type="button" className="grid size-11 place-items-center" aria-label="More servings" onClick={() => commit({ ...docRef.current, servings: docRef.current.servings + 1 })}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <section className="mt-8">
        <h2 className={quiet}>Ingredients</h2>
        <ul className="mt-1">
          {doc.ingredients.map((line, index) => (
            <li key={`${line}-${index}`} className="flex items-center">
              <p className="min-w-0 flex-1 py-2 text-lg">{line}</p>
              <RemoveButton label={`Remove ${line}`} onClick={() => commit({ ...docRef.current, ingredients: docRef.current.ingredients.filter((_, at) => at !== index) })} />
            </li>
          ))}
        </ul>
        <AddField
          label="Add an ingredient"
          value={ingredient}
          onChange={setIngredient}
          onSubmit={() => {
            const text = ingredient.trim();
            if (!text) return;
            commit({ ...docRef.current, ingredients: [...docRef.current.ingredients, text] });
            setIngredient("");
          }}
        />
      </section>
      <section className="mt-8">
        <h2 className={quiet}>Steps</h2>
        <ol className="mt-1">
          {doc.steps.map((line, index) => (
            <li key={`${line}-${index}`} className="flex items-center">
              <p className="min-w-0 flex-1 py-2 text-lg">
                <span className="mr-2 tabular-nums text-muted">{index + 1}.</span>
                {line}
              </p>
              <RemoveButton label={`Remove step ${index + 1}`} onClick={() => commit({ ...docRef.current, steps: docRef.current.steps.filter((_, at) => at !== index) })} />
            </li>
          ))}
        </ol>
        <AddField
          label="Next step"
          value={step}
          onChange={setStep}
          onSubmit={() => {
            const text = step.trim();
            if (!text) return;
            commit({ ...docRef.current, steps: [...docRef.current.steps, text] });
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
    <div className="mt-4 space-y-5">
      <label className="block">
        <span className={quiet}>Author</span>
        <input className="mt-1 h-12 w-full rounded-lg bg-sunken px-3 text-lg text-ink outline-none placeholder:text-muted" placeholder="Who wrote it" aria-label="Author" value={doc.author} onChange={(event) => commit({ ...doc, author: event.target.value })} />
      </label>
      <label className="block">
        <span className={quiet}>A line worth keeping</span>
        <textarea className="mt-1 min-h-24 w-full resize-none rounded-lg bg-sunken px-3 py-3 text-lg leading-relaxed text-ink italic outline-none placeholder:text-muted placeholder:not-italic" placeholder="The sentence you want to remember" aria-label="Quote" value={doc.quote} onChange={(event) => commit({ ...doc, quote: event.target.value })} />
      </label>
      <label className="block">
        <span className={quiet}>What you thought</span>
        <textarea className="mt-1 min-h-40 w-full resize-none rounded-lg bg-sunken px-3 py-3 text-lg leading-relaxed text-ink outline-none placeholder:text-muted" placeholder="A few lines is enough" aria-label="Note" value={doc.note} onChange={(event) => commit({ ...doc, note: event.target.value })} />
      </label>
    </div>
  );
}
