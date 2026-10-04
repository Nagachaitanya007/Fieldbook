import { createFileRoute, Link } from "@tanstack/react-router";
import { SignInGate } from "@/lib/auth/gates";
import { signIn } from "@/lib/auth/client";
import { inPhoneApp } from "@/fieldbook/save-file";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-tight">Fieldbook</h1>
        <p className="mt-2 text-pretty text-muted">
          {inPhoneApp()
            ? "This phone copy keeps notes on the device. Google sign-in needs the Fieldbook website. You can move notes with Export zip in Settings."
            : "Sign in with Google to keep a copy of your notes. This device still works if you skip it."}
        </p>
        <div className="mt-6">
          {inPhoneApp() ? (
            <Link to="/" className="inline-flex min-h-12 items-center font-medium">
              Back to notes
            </Link>
          ) : (
          <SignInGate
            fallback={
              <button
                type="button"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-4 font-medium text-accent-fg"
                onClick={() => void signIn("grok-google", { callbackURL: "/settings" })}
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
        </div>
      </div>
    </main>
  );
}
