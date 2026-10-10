type AndroidFiles = {
  beginSave(name: string, mime: string): void;
  appendSave(base64: string): void;
  finishSave(): void;
  pick(accept: string, id: string): void;
  pickMany?(accept: string, id: string, multiple: boolean): void;
  capturePhoto?(id: string): void;
  captureVideo?(id: string): void;
  startAudio?(id: string): void;
  stopAudio?(id: string): void;
  beginOpen?(name: string, mime: string): void;
  scheduleReminder?(id: string, title: string, body: string, whenMs: string, sound: string, uri: string): void;
  cancelReminder?(id: string): void;
  pickRingtone?(id: string, currentUri: string): void;
  previewTone?(sound: string, uri: string): void;
  stopTone?(): void;
  startGoogleSignIn?: () => void;
  signOutGoogle?: () => void;
  pullNotes?: () => string;
  pushNotes?: (json: string) => void;
};

type PickedItem = { url?: string; name?: string; mime?: string };

declare global {
  interface Window {
    FieldbookAndroid?: AndroidFiles;
    __fieldbookPicked?: (id: string, url: string, name: string, mime: string) => void;
    __fieldbookPickedMany?: (id: string, itemsJson: string) => void;
    __fieldbookAudioStarted?: (id: string, ok: boolean) => void;
    __fieldbookAudioStopped?: (id: string, url: string | null, name: string, mime: string) => void;
    __fieldbookRingtone?: (id: string, uri: string, name: string) => void;
    __fieldbookOpenNote?: (id: string) => void;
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

function pickId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fileFromBlob(blob: Blob, name: string, mime: string): File {
  const type = mime || blob.type || "application/octet-stream";
  const fallback = type.startsWith("image/") ? "photo.jpg" : type.startsWith("video/") ? "video.mp4" : "file";
  const filename = name && name !== "import" ? name : fallback;
  return new File([blob], filename, { type });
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

/** Hand a file to another app on the phone. Returns false when this is a browser. */
export async function openBlob(blob: Blob, filename: string): Promise<boolean> {
  const bridge = typeof window !== "undefined" ? window.FieldbookAndroid : undefined;
  if (!bridge?.beginOpen) return false;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  bridge.beginOpen(filename, blob.type || "application/octet-stream");
  const size = 24_000;
  for (let i = 0; i < bytes.length; i += size) bridge.appendSave(chunkBase64(bytes.subarray(i, i + size)));
  if (bytes.length === 0) bridge.appendSave("");
  bridge.finishSave();
  return true;
}

function waitForOne(id: string, start: () => void): Promise<File | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      delete window.__fieldbookPicked;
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
        .then((blob) => resolve(fileFromBlob(blob, name, mime)))
        .catch(() => resolve(null));
    };
    start();
  });
}

/** Open the phone's file picker. Resolves null if the person cancels. */
export function pickFile(accept: string): Promise<File | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge) return Promise.resolve(null);
  const id = pickId("pick");
  return waitForOne(id, () => bridge.pick(accept, id));
}

/** Open the phone gallery. The app reads the bytes itself, because the page cannot. */
export function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
  const bridge = window.FieldbookAndroid;
  const pickMany = bridge?.pickMany;
  if (!bridge || !pickMany) return Promise.resolve([]);
  return new Promise((resolve) => {
    const id = pickId("pics");
    const timer = window.setTimeout(() => {
      delete window.__fieldbookPickedMany;
      resolve([]);
    }, 120_000);
    window.__fieldbookPickedMany = (token, raw) => {
      if (token !== id) return;
      window.clearTimeout(timer);
      delete window.__fieldbookPickedMany;
      let items: PickedItem[] = [];
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) items = parsed as PickedItem[];
      } catch {
        resolve([]);
        return;
      }
      void Promise.all(
        items.map(async (item) => {
          if (!item?.url) return null;
          const res = await fetch(item.url);
          if (!res.ok) return null;
          const blob = await res.blob();
          return fileFromBlob(blob, item.name ?? "", item.mime ?? "");
        }),
      )
        .then((files) => resolve(files.filter((file): file is File => file != null)))
        .catch(() => resolve([]));
    };
    bridge.pickMany!(accept, id, multiple);
  });
}

/** Open the phone camera and return the picture, or null if they cancel. */
export function capturePhoto(): Promise<File | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge?.capturePhoto) return Promise.resolve(null);
  const id = pickId("cap");
  return waitForOne(id, () => bridge.capturePhoto!(id));
}

/** Open the phone camera for a short video. Returns null if they cancel. */
export function captureVideo(): Promise<File | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge?.captureVideo) return Promise.resolve(null);
  const id = pickId("vid");
  return waitForOne(id, () => bridge.captureVideo!(id));
}

/** Start the phone's own microphone. The page microphone does not work inside the app. */
export function startPhoneAudio(id: string): Promise<boolean> {
  const bridge = window.FieldbookAndroid;
  if (!bridge?.startAudio) return Promise.resolve(false);
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      delete window.__fieldbookAudioStarted;
      resolve(false);
    }, 20_000);
    window.__fieldbookAudioStarted = (token, ok) => {
      if (token !== id) return;
      window.clearTimeout(timer);
      delete window.__fieldbookAudioStarted;
      resolve(ok !== false);
    };
    bridge.startAudio!(id);
  });
}

/** Stop the phone microphone and return the clip, or null if it was empty. */
export function stopPhoneAudio(id: string): Promise<File | null> {
  const bridge = window.FieldbookAndroid;
  if (!bridge?.stopAudio) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      delete window.__fieldbookAudioStopped;
      resolve(null);
    }, 15_000);
    window.__fieldbookAudioStopped = (token, url, name, mime) => {
      if (token !== id) return;
      window.clearTimeout(timer);
      delete window.__fieldbookAudioStopped;
      if (!url) {
        resolve(null);
        return;
      }
      void fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error("Could not read that recording.");
          return res.blob();
        })
        .then((blob) => resolve(fileFromBlob(blob, name, mime || "audio/mp4")))
        .catch(() => resolve(null));
    };
    bridge.stopAudio!(id);
  });
}