import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BackLink, Button, fieldClass } from "@/components/fieldbook/ui";
import { useFieldbook } from "@/fieldbook/store";
import { inPhoneApp, pickFile, saveBlob } from "@/fieldbook/save-file";
import { googleSignIn, phoneGoogle, pullAccountPacket, pushAccountPacket, readGoogleAccount, signOutGoogle, type GoogleAccount } from "@/fieldbook/google-account";
import { useTheme } from "@/fieldbook/theme";
import type { SyncPacket } from "@/fieldbook/types";
import { signIn } from "@/lib/auth/client";
import { SignInGate, UserButton } from "@/lib/auth/gates";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const pinSet = useFieldbook((state) => state.pinSet);
  const setPin = useFieldbook((state) => state.setPin);
  const clearPin = useFieldbook((state) => state.clearPin);
  const downloadExport = useFieldbook((state) => state.downloadExport);
  const importZipFile = useFieldbook((state) => state.importZipFile);
  const syncPacket = useFieldbook((state) => state.syncPacket);
  const importSync = useFieldbook((state) => state.importSync);
  const syncAccount = useFieldbook((state) => state.syncAccount);
  const setBanner = useFieldbook((state) => state.setBanner);
  const [pin, setPinValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [message, setMessage] = useState("");
  const [syncing, setSyncing] = useState(false);
  const zipRef = useRef<HTMLInputElement>(null);
  const syncRef = useRef<HTMLInputElement>(null);
  const { choice, choose } = useTheme();
  const [google, setGoogle] = useState<GoogleAccount | null>(null);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    setPhone(phoneGoogle());
    setGoogle(readGoogleAccount());
    const refresh = () => setGoogle(readGoogleAccount());
    window.addEventListener("fieldbook-account", refresh);
    return () => window.removeEventListener("fieldbook-account", refresh);
  }, []);

  async function savePin() {
    if (!/^\d{4,8}$/.test(pin) || pin !== confirm) {
      setMessage("Use 4 to 8 digits, and enter them twice.");
      return;
    }
    await setPin(pin);
    setPinValue("");
    setConfirm("");
    setMessage("Fieldbook will ask for this PIN the next time it opens.");
  }

  async function removePin() {
    const ok = await clearPin(current);
    setMessage(ok ? "PIN removed." : "That PIN did not match.");
    if (ok) setCurrent("");
  }

  function downloadPacket() {
    const packet = syncPacket();
    const blob = new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" });
    const name = "fieldbook-sync.json";
    void saveBlob(blob, name).then((onPhone) => {
      if (onPhone) setBanner(`Saved ${name} in Downloads.`);
    });
  }

  async function chooseZip() {
    if (inPhoneApp()) {
      const file = await pickFile("application/zip");
      if (!file) return;
      await importZipFile(file).catch((error: unknown) => {
        setBanner(error instanceof Error ? error.message : "Could not import that zip.");
      });
      return;
    }
    zipRef.current?.click();
  }

  async function syncPhone() {
    setSyncing(true);
    try {
      const remote = pullAccountPacket();
      let conflicts = 0;
      if (remote) {
        const result = await importSync(JSON.parse(remote) as SyncPacket);
        conflicts = result.conflicts;
      }
      pushAccountPacket(JSON.stringify(syncPacket()));
      setBanner(
        conflicts
          ? `${conflicts} field${conflicts === 1 ? "" : "s"} need a choice.`
          : "Synced notes for this Google account on this phone.",
      );
    } catch (error: unknown) {
      setBanner(error instanceof Error ? error.message : "Could not sync.");
    } finally {
      setSyncing(false);
    }
  }

  async function choosePacket() {
    if (inPhoneApp()) {
      const file = await pickFile("application/json");
      if (!file) return;
      try {
        const packet = JSON.parse(await file.text()) as SyncPacket;
        const result = await importSync(packet);
        setBanner(
          result.conflicts
            ? `Applied ${result.applied} notes. ${result.conflicts} field${result.conflicts === 1 ? "" : "s"} need a choice.`
            : `Applied ${result.applied} notes.`,
        );
      } catch (error: unknown) {
        setBanner(error instanceof Error ? error.message : "Could not read that packet.");
      }
      return;
    }
    syncRef.current?.click();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-4">
      <header className="flex items-center gap-2">
        <BackLink />
        <h1 className="font-semibold text-3xl">Settings</h1>
      </header>
      <p className="mt-3 text-pretty text-muted">Notes stay on this device. Photos and voice stay here too. Sign in with Google when you are online to keep a copy of the words for that account.</p>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">Appearance</h2>
        <p className="mt-2 text-pretty text-muted">Light, dark, or whatever this device is using.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["light", "Light"],
              ["dark", "Dark"],
              ["system", "Match device"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={choice === id}
              className={`min-h-11 rounded-full px-4 font-medium ${choice === id ? "bg-accent text-accent-fg" : "bg-sunken text-ink"}`}
              onClick={() => choose(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">App lock</h2>
        <p className="mt-2 text-pretty text-muted">A PIN stored only as a hash. It is not a password manager, and it is not your account.</p>
        {pinSet ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void removePin();
            }}
          >
            <input
              className={fieldClass}
              inputMode="numeric"
              autoComplete="off"
              aria-label="Current PIN"
              placeholder="Current PIN"
              value={current}
              onChange={(event) => setCurrent(event.target.value.replace(/\D/g, "").slice(0, 8))}
            />
            <Button type="submit" variant="danger">
              Remove PIN
            </Button>
          </form>
        ) : (
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void savePin();
            }}
          >
            <input
              className={fieldClass}
              inputMode="numeric"
              autoComplete="off"
              aria-label="New PIN"
              placeholder="New PIN"
              value={pin}
              onChange={(event) => setPinValue(event.target.value.replace(/\D/g, "").slice(0, 8))}
            />
            <input
              className={fieldClass}
              inputMode="numeric"
              autoComplete="off"
              aria-label="Confirm PIN"
              placeholder="Confirm PIN"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 8))}
            />
            <Button type="submit" variant="primary">
              Set PIN
            </Button>
          </form>
        )}
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">Export and import</h2>
        <p className="mt-2 text-pretty text-muted">A zip with one text file per note, plus the photos, clips, and files. Importing it back uses the same conflict rule as sync.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void downloadExport()}>
            Export zip
          </Button>
          <Button onClick={() => void chooseZip()}>Import zip</Button>
        </div>
        <input
          ref={zipRef}
          className="sr-only"
          type="file"
          accept="application/zip,.zip"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void importZipFile(file).catch((error: unknown) => {
              setBanner(error instanceof Error ? error.message : "Could not import that zip.");
            });
          }}
        />
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">Google account</h2>
        <p className="mt-2 text-pretty text-muted">
          Optional. Fieldbook still works on this device if you never sign in. When you are online, Continue with Google signs this phone or computer into your Google account. Sync keeps a copy of the words, checklist, and captions for that account. Photos and voice stay on the device. If the same field changed in two places, both versions are kept and you choose.
        </p>
        <div className="mt-4 space-y-3">
          {phone && google ? (
              <>
                <p className="text-pretty">Signed in as {google.name || google.email}{google.email && google.name ? ` · ${google.email}` : ""}</p>
                <Button
                  variant="primary"
                  disabled={syncing}
                  onClick={() => void syncPhone()}
                >
                  {syncing ? "Syncing…" : "Sync now"}
                </Button>
                <Button
                  onClick={() => {
                    signOutGoogle();
                    setGoogle(null);
                  }}
                >
                  Sign out
                </Button>
              </>
          ) : (
            <SignInGate
              fallback={
                <Button
                  variant="primary"
                  onClick={() => {
                    if (phoneGoogle()) {
                      void googleSignIn()
                        .then((account) => {
                          if (account) setBanner(`Signed in as ${account.email || account.name}.`);
                        })
                        .catch((error: unknown) => {
                          setBanner(error instanceof Error ? error.message : "Could not sign in with Google.");
                        });
                      return;
                    }
                    void signIn("grok-google", { callbackURL: "/settings" }).catch((error: unknown) => {
                      setBanner(error instanceof Error ? error.message : "Could not start Google sign-in.");
                    });
                  }}
                >
                  Continue with Google
                </Button>
              }
            >
              <UserButton />
              <Button
                variant="primary"
                disabled={syncing}
                onClick={() => {
                  setSyncing(true);
                  void syncAccount()
                    .catch((error: unknown) => {
                      setBanner(error instanceof Error ? error.message : "Could not sync.");
                    })
                    .finally(() => setSyncing(false));
                }}
              >
                {syncing ? "Syncing…" : "Sync now"}
              </Button>
            </SignInGate>
          )}
        </div>
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">Sync stub</h2>
        <p className="mt-2 text-pretty text-muted">
          No server. A packet moves note text between two copies of Fieldbook. If the same field changed in both, both versions are kept and you are asked. Media still travels in the zip.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={downloadPacket}>Download packet</Button>
          <Button onClick={() => void choosePacket()}>Apply packet</Button>
        </div>
        <input
          ref={syncRef}
          className="sr-only"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void file.text().then(async (raw) => {
              const packet = JSON.parse(raw) as SyncPacket;
              const result = await importSync(packet);
              setBanner(
                result.conflicts
                  ? `Applied ${result.applied} notes. ${result.conflicts} field${result.conflicts === 1 ? "" : "s"} need a choice.`
                  : `Applied ${result.applied} notes.`,
              );
            }).catch((error: unknown) => {
              setBanner(error instanceof Error ? error.message : "Could not read that packet.");
            });
          }}
        />
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-2xl">Also</h2>
        <div className="mt-3 flex flex-col items-start gap-1">
          <Link to="/tags" className="inline-flex min-h-12 items-center font-medium">
            Rename tags
          </Link>
          <Link to="/trash" className="inline-flex min-h-12 items-center font-medium">
            Recently deleted
          </Link>
          <Link to="/conflicts" className="inline-flex min-h-12 items-center font-medium">
            Field choices
          </Link>
        </div>
        <p className="mt-4 text-sm text-pretty text-muted">Install Fieldbook from the browser menu to keep it on your home screen. It opens offline after that.</p>
      </section>
    </main>
  );
}
