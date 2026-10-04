import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-tight">Fieldbook</h1>
        <p className="mt-2 text-pretty text-muted">
          Google sign-in is off for now. It will come back later. Notes stay on this device.
        </p>
        <Link to="/" className="mt-6 inline-flex min-h-12 items-center font-medium">
          Back to notes
        </Link>
      </div>
    </main>
  );
}
