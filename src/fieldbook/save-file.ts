type AndroidFiles = {
  beginSave(name: string, mime: string): void;
  appendSave(base64: string): void;
  finishSave(): void;
  pick(accept: string, id: string): void;
  startGoogleSignIn?: () => void;
  signOutGoogle?: () => void;
  pullNotes?: () => string;
  pushNotes?: (json: string) => void;
};

declare global {
  interface Window {
    FieldbookAndroid?: AndroidFiles;
    __fieldbookPicked?: (id: string, url: string, name: string, mime: string) => void;
  }
}

export function inPhoneApp(): boolean {
  return typeof window !== "undefined" && typeof window.FieldbookAndroid?.beginSave === "function";
}

function chunkBase64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 1) text += String.fromCharCode(bytes[i]);
  return btoa(text);
}

/** Save a file. On the phone this lands in Downloads. Returns true when the phone app handled it. */
export async function saveBlob(blob: Blob, filename: string): Promise<boolean> {
  const bridge = typeof window !== "undefined" ? window.FieldbookAndroid : undefined;
  if (!bridge) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return false;
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  bridge.beginSave(filename, blob.type || "application/octet-stream");
  const size = 24_000;
  for (let i = 0; i < bytes.length; i += size) bridge.appendSave(chunkBase64(bytes.subarray(i, i + size)));
  if (bytes.length === 0) bridge.appendSave("");
  bridge.finishSave();
  return true;
}

/** Open the phone's file picker. Resolves null if the person cancels. */
export function pickFile(accept: string): Promise<File | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge) return Promise.resolve(null);
  return new Promise((resolve) => {
    const id = `pick-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = window.setTimeout(() => {
      if (window.__fieldbookPicked) delete window.__fieldbookPicked;
      resolve(null);
    }, 120_000);
    window.__fieldbookPicked = (token, url, name, mime) => {
      if (token !== id) return;
      window.clearTimeout(timer);
      delete window.__fieldbookPicked;
      if (!url) {
        resolve(null);
        return;
      }
      void fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error("Could not read that file.");
          return res.blob();
        })
        .then((blob) => resolve(new File([blob], name || "import", { type: mime || blob.type || "application/octet-stream" })))
        .catch(() => resolve(null));
    };
    bridge.pick(accept, id);
  });
}
