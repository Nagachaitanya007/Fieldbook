import { FILE_MAX_BYTES, VIDEO_MAX_SEC } from "./types";

type DetectHit = { rawValue?: string };
type Detector = { detect: (source: ImageBitmap) => Promise<DetectHit[]> };

type DetectorWindow = Window & {
  TextDetector?: new () => Detector;
  BarcodeDetector?: new () => Detector;
  SpeechRecognition?: new () => SpeechRec;
  webkitSpeechRecognition?: new () => SpeechRec;
};

type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
};

type SpeechResultEvent = {
  results: ArrayLike<{ 0: { transcript: string } }>;
};

export function pickAudioMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const android = typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
  const options = android
    ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/aac"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function pickVideoMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const options = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function bytesOk(size: number): boolean {
  return size <= FILE_MAX_BYTES;
}

export function readDuration(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that video."));
    };
    video.src = url;
  });
}

export async function assertVideoLength(blob: Blob): Promise<void> {
  const duration = await readDuration(blob);
  if (!Number.isFinite(duration)) {
    throw new Error("Couldn't read the length. Use a clip under 60 seconds.");
  }
  if (duration > VIDEO_MAX_SEC + 0.25) {
    throw new Error("That video is longer than 60 seconds. Fieldbook only keeps short clips.");
  }
}

export async function readImageText(blob: Blob): Promise<{ text: string; available: boolean }> {
  const win = window as DetectorWindow;
  const available = Boolean(win.TextDetector || win.BarcodeDetector);
  if (!available) return { text: "", available: false };
  try {
    const bitmap = await createImageBitmap(blob);
    const parts: string[] = [];
    if (win.TextDetector) {
      const hits = await new win.TextDetector().detect(bitmap);
      for (const hit of hits) if (hit.rawValue) parts.push(hit.rawValue);
    }
    if (win.BarcodeDetector) {
      const hits = await new win.BarcodeDetector().detect(bitmap);
      for (const hit of hits) if (hit.rawValue) parts.push(hit.rawValue);
    }
    bitmap.close();
    const text = [...new Set(parts.map((part) => part.trim()).filter(Boolean))].join("\n");
    return { text, available: true };
  } catch {
    return { text: "", available: true };
  }
}

export function startRecognition(onText: (text: string) => void): SpeechRec | null {
  const win = window as DetectorWindow;
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = navigator.language || "en-US";
  rec.onresult = (ev) => {
    let text = "";
    for (let i = 0; i < ev.results.length; i += 1) text += ev.results[i]?.[0]?.transcript ?? "";
    onText(text.trim());
  };
  rec.onerror = () => {};
  try {
    rec.start();
  } catch {
    return null;
  }
  return rec;
}

export async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const encoded = new TextEncoder().encode(pin);
  const bytes = new Uint8Array(salt.byteLength + encoded.byteLength);
  bytes.set(salt, 0);
  bytes.set(encoded, salt.byteLength);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

export function randomSalt(): Uint8Array {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

export function saltToString(salt: Uint8Array): string {
  return btoa(String.fromCharCode(...salt));
}

export function saltFromString(value: string): Uint8Array {
  const binary = atob(value);
  const salt = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) salt[i] = binary.charCodeAt(i);
  return salt;
}

export function pinsMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
