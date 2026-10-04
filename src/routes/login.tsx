import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SignInGate } from "@/lib/auth/gates";
import { signIn } from "@/lib/auth/client";
import { inPhoneApp } from "@/fieldbook/save-file";
import { googleSignIn, phoneGoogle, readGoogleAccount, type GoogleAccount } from "@/fieldbook/google-account";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const [phone, setPhone] = useState(false);
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setPhone(inPhoneApp());
    setAccount(readGoogleAccount());
    const refresh = () => setAccount(readGoogleAccount());
    window.addEventListener("fieldbook-account", refresh);
    return () => window.removeEventListener("fieldbook-account", refresh);
  }, []);

  function continueGoogle() {
    setMessage("");
    if (phoneGoogle()) {
      void googleSignIn()
        .then((next) => {
          if (next) setAccount(next);
        })
        .catch((error: unknown) => {
          setMessage(error instanceof Error ? error.message : "Could not sign in with Google.");
        });
      return;
    }
    void signIn("grok-google", { callbackURL: "/settings" }).catch((error: unknown) => {
      setMessage(error instanceof Error ? error.message : "Could not start Google sign-in.");
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-tight">Fieldbook</h1>
        <p className="mt-2 text-pretty text-muted">
          Sign in with Google when you are online. This device still works if you skip it.
        </p>
        <div className="mt-6">
          {phone && account ? (
            <>
              <p>Signed in as {account.email || account.name}.</p>
              <Link to="/settings" className="mt-4 inline-flex min-h-12 items-center font-medium">
                Back to settings
              </Link>
            </>
          ) : (
            <SignInGate
              fallback={
                <button
                  type="button"
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-4 font-medium text-accent-fg"
                  onClick={continueGoogle}
                >
                  Continue with Google
                </button>
              }
            >
              <p>You are signed in.</p>
              <Link to="/settings" className="mt-4 inline-flex min-h-12 items-center font-medium">
                Back to settings
              </Link>
            </SignInGate>
          )}
          {message ? <p className="mt-3 text-pretty text-sm">{message}</p> : null}
          <Link to="/" className="mt-4 inline-flex min-h-12 items-center font-medium">
            Back to notes
          </Link>
        </div>
      </div>
    </main>
  );
}
