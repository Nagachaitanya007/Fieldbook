import { Delete } from "lucide-react";
import { useState } from "react";
import { useFieldbook } from "@/fieldbook/store";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const;

export function LockScreen() {
  const unlock = useFieldbook((state) => state.unlock);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  function push(key: string) {
    setError(false);
    if (key === "del") {
      setPin((value) => value.slice(0, -1));
      return;
    }
    setPin((value) => (value.length >= 8 ? value : value + key));
  }

  async function submit() {
    if (pin.length < 4 || busy) return;
    setBusy(true);
    const ok = await unlock(pin);
    setBusy(false);
    if (!ok) {
      setError(true);
      setPin("");
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-8">
      <h1 className="text-2xl font-medium">Fieldbook</h1>
      <p className="mt-2 text-muted">This book is locked.</p>
      <p className={`mt-6 flex h-8 gap-2 ${error ? "field-shake" : ""}`} aria-live="polite">
        {Array.from({ length: Math.max(pin.length, 4) }).map((_, index) => (
          <span key={index} className={`size-3 rounded-full ${index < pin.length ? "bg-ink" : "border border-line"}`} />
        ))}
      </p>
      {error ? <p className="mt-3 text-danger">Wrong PIN.</p> : <p className="mt-3 text-sm text-muted">The PIN is stored as a hash on this device.</p>}
      <div className="mt-6 grid grid-cols-3 gap-2">
        {KEYS.map((key) =>
          key === "" ? (
            <span key="gap" />
          ) : (
            <button
              key={key}
              type="button"
              className="grid min-h-14 place-items-center rounded-lg border border-line bg-card text-xl font-medium"
              onClick={() => push(key)}
              aria-label={key === "del" ? "Delete digit" : key}
            >
              {key === "del" ? <Delete aria-hidden="true" /> : key}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        className="mt-4 min-h-12 rounded-md bg-accent font-medium text-accent-fg disabled:opacity-50"
        disabled={pin.length < 4 || busy}
        onClick={() => void submit()}
      >
        Unlock
      </button>
      <input
        className="sr-only"
        inputMode="numeric"
        autoComplete="off"
        aria-label="PIN"
        value={pin}
        onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
      />
    </main>
  );
}
