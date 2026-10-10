import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { noteMode, parseMeeting, type MeetingReminder, type ReminderSound } from "@/fieldbook/modes";
import { inPhoneApp } from "@/fieldbook/save-file";
import { useFieldbook } from "@/fieldbook/store";
import type { Note } from "@/fieldbook/types";

const MAX_WAIT = 6 * 60 * 60 * 1000;
const LATE_MS = 15_000;

type Armed = { sig: string; label: string; timer: number };

const armed = new Map<string, Armed>();
let pendingNoteId: string | null = null;
let player: HTMLAudioElement | null = null;

declare global {
  interface Window {
    __fieldbookRingtone?: (id: string, uri: string, name: string) => void;
    __fieldbookOpenNote?: (id: string) => void;
  }
}

export function splitStamp(at: number): { date: string; time: string } {
  const when = new Date(at);
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`,
    time: `${pad(when.getHours())}:${pad(when.getMinutes())}`,
  };
}

export function nextHourStamp(now = new Date()): { date: string; time: string } {
  const when = new Date(now);
  when.setMinutes(0, 0, 0);
  when.setHours(when.getHours() + 1);
  return splitStamp(when.getTime());
}

export function stampFromFields(date: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const at = new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
  return Number.isFinite(at) ? at : null;
}

function soundSrc(sound: ReminderSound): string {
  return sound === "garden" ? "/sounds/garden.ogg" : "/sounds/soothe.ogg";
}

export function playReminderSound(sound: ReminderSound): Promise<void> {
  if (typeof Audio === "undefined") return Promise.resolve();
  if (!player) player = new Audio();
  player.pause();
  player.loop = false;
  player.volume = 1;
  player.src = soundSrc(sound);
  player.currentTime = 0;
  return player.play().then(() => undefined);
}

export function stopReminderSound(): void {
  player?.pause();
}

export function primeAlarmAudio(): void {
  if (typeof Audio === "undefined") return;
  if (!player) player = new Audio();
  player.src = soundSrc("soothe");
  player.volume = 0.001;
  void player
    .play()
    .then(() => {
      player?.pause();
      if (player) player.volume = 1;
    })
    .catch(() => {
      if (player) player.volume = 1;
    });
}

export async function enableReminders(): Promise<boolean> {
  if (inPhoneApp()) return true;
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    return (await Notification.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

export async function previewReminder(sound: ReminderSound, uri: string): Promise<void> {
  const android = window.FieldbookAndroid;
  if ((sound === "system" || sound === "custom") && android?.previewTone) {
    stopReminderSound();
    android.previewTone(sound, uri);
    return;
  }
  if (android?.stopTone) android.stopTone();
  try {
    await playReminderSound(sound === "garden" ? "garden" : "soothe");
  } catch {
    if (android?.previewTone) android.previewTone(sound === "garden" ? "garden" : "soothe", "");
  }
}

export function pickReminderSound(currentUri: string): Promise<{ uri: string; name: string } | null> {
  const android = window.FieldbookAndroid;
  if (!android?.pickRingtone) return Promise.resolve(null);
  const id = `ring-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      delete window.__fieldbookRingtone;
      resolve(null);
    }, 120_000);
    window.__fieldbookRingtone = (token, uri, name) => {
      if (token !== id) return;
      window.clearTimeout(timer);
      delete window.__fieldbookRingtone;
      if (!uri) resolve(null);
      else resolve({ uri, name: name.trim() || "Chosen sound" });
    };
    android.pickRingtone!(id, currentUri);
  });
}

function reminderSig(reminder: MeetingReminder): string {
  return `${reminder.at}|${reminder.sound}|${reminder.uri}`;
}

function alarmLabel(note: Note): string {
  const title = (note.title.value.trim() || "Meeting").slice(0, 80);
  const when = parseMeeting(note.body.value).when.trim().slice(0, 140);
  return `${title}\n${when}`;
}

function pushPhone(note: Note, reminder: MeetingReminder): void {
  const android = window.FieldbookAndroid;
  if (!android?.scheduleReminder) return;
  const [title, when] = alarmLabel(note).split("\n");
  android.scheduleReminder(note.id, title || "Meeting", when || "Time for this meeting", String(reminder.at), reminder.sound, reminder.sound === "custom" ? reminder.uri : "");
}

function cancelPhone(id: string): void {
  const android = window.FieldbookAndroid;
  if (android?.cancelReminder) android.cancelReminder(id);
}

function fireWeb(note: Note, reminder: MeetingReminder, notify: (text: string) => void): void {
  const title = note.title.value.trim() || "Meeting";
  const when = parseMeeting(note.body.value).when.trim();
  const body = when || "Time for this meeting";
  void playReminderSound(reminder.sound).catch(() => {});
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      const popup = new Notification(title, { body, silent: true, tag: `fieldbook-${note.id}` });
      popup.onclick = () => {
        window.focus();
        window.__fieldbookOpenNote?.(note.id);
        popup.close();
      };
    } catch {
      /* the banner still shows */
    }
  }
  notify(`${title} · ${body}`);
}

function armWeb(note: Note, reminder: MeetingReminder, sig: string, label: string, notify: (text: string) => void): void {
  const delay = reminder.at - Date.now();
  const wait = Math.min(Math.max(delay, 0), MAX_WAIT);
  const timer = window.setTimeout(() => {
    const fresh = useFieldbook.getState().notes.find((item) => item.id === note.id);
    if (!fresh || fresh.deletedAt.value != null || (fresh.mode ?? "note") !== "meeting") {
      armed.delete(note.id);
      return;
    }
    const next = parseMeeting(fresh.body.value).reminder;
    if (!next || reminderSig(next) !== sig) return;
    if (next.at > Date.now() + 1500) {
      armWeb(fresh, next, sig, alarmLabel(fresh), notify);
      return;
    }
    armed.set(note.id, { sig, label, timer: 0 });
    if (next.at < Date.now() - LATE_MS) return;
    fireWeb(fresh, next, notify);
  }, wait);
  armed.set(note.id, { sig, label, timer });
}

export function syncReminders(notes: Note[], notify: (text: string) => void): void {
  const phone = inPhoneApp();
  const keep = new Set<string>();
  const now = Date.now();
  for (const note of notes) {
    if (note.deletedAt.value != null) continue;
    if (noteMode(note) !== "meeting") continue;
    const reminder = parseMeeting(note.body.value).reminder;
    if (!reminder || !Number.isFinite(reminder.at)) continue;
    keep.add(note.id);
    const sig = reminderSig(reminder);
    const label = alarmLabel(note);
    const prev = armed.get(note.id);
    if (reminder.at <= now) {
      if (prev?.sig === sig && prev.timer === 0 && prev.label === label) continue;
      if (prev?.timer) window.clearTimeout(prev.timer);
      if (!phone && reminder.at >= now - LATE_MS && prev?.sig !== sig) fireWeb(note, reminder, notify);
      if (phone && reminder.at < now - LATE_MS) cancelPhone(note.id);
      armed.set(note.id, { sig, label, timer: 0 });
      continue;
    }
    if (phone) {
      if (prev?.sig === sig && prev.label === label) continue;
      if (prev?.timer) window.clearTimeout(prev.timer);
      pushPhone(note, reminder);
      armed.set(note.id, { sig, label, timer: 0 });
      continue;
    }
    if (prev?.sig === sig && prev.timer) continue;
    if (prev?.timer) window.clearTimeout(prev.timer);
    armWeb(note, reminder, sig, label, notify);
  }
  for (const [id, row] of armed) {
    if (keep.has(id)) continue;
    if (row.timer) window.clearTimeout(row.timer);
    if (phone) cancelPhone(id);
    armed.delete(id);
  }
}

export function useMeetingReminders(): void {
  const notes = useFieldbook((state) => state.notes);
  const ready = useFieldbook((state) => state.ready);
  const pinSet = useFieldbook((state) => state.pinSet);
  const unlocked = useFieldbook((state) => state.unlocked);
  const setBanner = useFieldbook((state) => state.setBanner);
  const navigate = useNavigate();
  const openAllowed = ready && (!pinSet || unlocked);

  useEffect(() => {
    window.__fieldbookOpenNote = (id: string) => {
      if (!id) return;
      pendingNoteId = id;
      if (!openAllowed) return;
      pendingNoteId = null;
      void navigate({ to: "/note/$noteId", params: { noteId: id } });
    };
    if (openAllowed && pendingNoteId) {
      const id = pendingNoteId;
      pendingNoteId = null;
      void navigate({ to: "/note/$noteId", params: { noteId: id } });
    }
    return () => {
      delete window.__fieldbookOpenNote;
    };
  }, [openAllowed, navigate]);

  useEffect(() => {
    if (!ready) return;
    syncReminders(notes, (text) => {
      if (pinSet && !unlocked) return;
      setBanner(text);
    });
  }, [ready, notes, pinSet, unlocked, setBanner]);
}
