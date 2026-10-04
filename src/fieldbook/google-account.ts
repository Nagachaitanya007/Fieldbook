export type GoogleAccount = {
  name: string;
  email: string;
  sub: string;
};

const KEY = "fieldbook-google-account";

declare global {
  interface Window {
    __fieldbookGoogleDone?: (raw: string | null) => void;
  }
}

export function readGoogleAccount(): GoogleAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GoogleAccount;
    if (!parsed || (!parsed.email && !parsed.name)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function phoneGoogle(): boolean {
  return typeof window !== "undefined" && typeof window.FieldbookAndroid?.startGoogleSignIn === "function";
}

export function googleSignIn(): Promise<GoogleAccount | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge?.startGoogleSignIn) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      delete window.__fieldbookGoogleDone;
      resolve(null);
    }, 300_000);
    window.__fieldbookGoogleDone = (raw) => {
      window.clearTimeout(timer);
      delete window.__fieldbookGoogleDone;
      if (!raw) {
        resolve(null);
        return;
      }
      try {
        const parsed = JSON.parse(raw) as GoogleAccount & { error?: string };
        if (parsed.error) {
          reject(new Error(parsed.error));
          return;
        }
        if (!parsed.email && !parsed.name) {
          resolve(null);
          return;
        }
        localStorage.setItem(KEY, JSON.stringify({ name: parsed.name || "", email: parsed.email || "", sub: parsed.sub || "" }));
        window.dispatchEvent(new Event("fieldbook-account"));
        resolve({ name: parsed.name || "", email: parsed.email || "", sub: parsed.sub || "" });
      } catch {
        reject(new Error("Could not read the Google account."));
      }
    };
    try {
      bridge.startGoogleSignIn?.();
    } catch (error) {
      window.clearTimeout(timer);
      delete window.__fieldbookGoogleDone;
      reject(error instanceof Error ? error : new Error("Could not start Google sign-in."));
    }
  });
}

export function signOutGoogle(): void {
  window.FieldbookAndroid?.signOutGoogle?.();
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("fieldbook-account"));
}

export function pullAccountPacket(): string {
  return window.FieldbookAndroid?.pullNotes?.() ?? "";
}

export function pushAccountPacket(json: string): void {
  window.FieldbookAndroid?.pushNotes?.(json);
}
