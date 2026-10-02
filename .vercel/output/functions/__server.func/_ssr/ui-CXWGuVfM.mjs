import { i as __toESM } from "../_runtime.mjs";
import { t as __exportAll } from "./rolldown-runtime-D7D4PA-g.mjs";
import { J as require_jsx_runtime, Y as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as create } from "../_libs/zustand.mjs";
import { i as zipSync, n as strToU8, r as unzipSync, t as strFromU8 } from "../_libs/fflate.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/ui-CXWGuVfM.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var format_exports = /* @__PURE__ */ __exportAll({
	RichText: () => RichText,
	daysLeft: () => daysLeft,
	displayTitle: () => displayTitle,
	fieldLabel: () => fieldLabel,
	firstLine: () => firstLine,
	formatBytes: () => formatBytes,
	isHttpUrl: () => isHttpUrl,
	mediaPath: () => mediaPath,
	noteFileName: () => noteFileName,
	noteToText: () => noteToText,
	previewField: () => previewField,
	toggleList: () => toggleList,
	wrapSelection: () => wrapSelection
});
function displayTitle(note) {
	return note.title.value.trim() || "Untitled";
}
function formatBytes(size) {
	if (size < 1024) return `${size} B`;
	if (size < 1048576) return `${Math.round(size / 1024)} KB`;
	return `${(size / 1048576).toFixed(1)} MB`;
}
function daysLeft(deletedAt, now = Date.now()) {
	const remain = deletedAt + 2592e6 - now;
	return Math.max(0, Math.ceil(remain / 864e5));
}
function safeName(value) {
	return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}
function noteFileName(note) {
	return `notes/${safeName(note.title.value) || "untitled"}-${note.id.slice(0, 8)}.txt`;
}
function mediaPath(att) {
	return `media/${att.id}-${safeName(att.name) || att.kind}`;
}
function noteToText(note, attachments) {
	const lines = [
		displayTitle(note),
		"",
		`Tag: ${note.tag.value || "—"}`,
		`Pinned: ${note.pinned.value ? "yes" : "no"}`,
		`Created: ${new Date(note.createdAt).toISOString()}`,
		`Updated: ${new Date(note.updatedAt).toISOString()}`,
		"",
		note.body.value.trim() || "(no body)",
		"",
		"Checklist:"
	];
	if (!note.checklist.value.length) lines.push("(none)");
	for (const item of note.checklist.value) lines.push(`${item.done ? "[x]" : "[ ]"} ${item.text}`);
	lines.push("", "Attachments:");
	const rows = attachments.filter((row) => row.noteId === note.id);
	if (!rows.length) lines.push("(none)");
	for (const row of rows) {
		if (row.kind === "link") {
			lines.push(`- link: ${row.linkUrl}`);
			if (row.linkTitle) lines.push(`  title: ${row.linkTitle}`);
			continue;
		}
		lines.push(`- ${row.kind}: ${mediaPath(row)}`);
		if (row.caption) lines.push(`  caption: ${row.caption}`);
		if (row.transcript) lines.push(`  transcript: ${row.transcript}`);
		if (row.ocrText) lines.push(`  text: ${row.ocrText}`);
	}
	lines.push("");
	return lines.join("\n");
}
function inlineNodes(text, keyPrefix) {
	return text.split("**").map((part, index) => {
		if (index % 2 === 1) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
			className: "font-semibold",
			children: part
		}, `${keyPrefix}-b${index}`);
		return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: part }, `${keyPrefix}-t${index}`);
	});
}
function RichText({ text }) {
	const lines = text.split("\n");
	const blocks = [];
	let list = [];
	let listStart = 0;
	const flush = (key) => {
		if (!list.length) return;
		blocks.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "my-2 list-disc space-y-1 pl-5",
			children: list.map((line, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: inlineNodes(line, `${key}-${index}`) }, `${key}-${index}`))
		}, `list-${key}`));
		list = [];
	};
	lines.forEach((line, index) => {
		if (line.startsWith("- ")) {
			if (!list.length) listStart = index;
			list.push(line.slice(2));
			return;
		}
		flush(listStart);
		if (!line.trim()) {
			blocks.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-2" }, `sp-${index}`));
			return;
		}
		blocks.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-pretty",
			children: inlineNodes(line, `p${index}`)
		}, `p-${index}`));
	});
	flush(listStart);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "space-y-1 leading-relaxed",
		children: blocks
	});
}
function wrapSelection(value, start, end) {
	const selected = value.slice(start, end) || "text";
	return {
		next: `${value.slice(0, start)}**${selected}**${value.slice(end)}`,
		from: start + 2,
		to: start + 2 + selected.length
	};
}
function toggleList(value, start, end) {
	const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
	const lineEndIdx = value.indexOf("\n", end);
	const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
	const lines = value.slice(lineStart, lineEnd).split("\n");
	const listed = lines.every((line) => line.startsWith("- ") || line.length === 0);
	const nextBlock = lines.map((line) => {
		if (!line) return line;
		if (listed) return line.startsWith("- ") ? line.slice(2) : line;
		return line.startsWith("- ") ? line : `- ${line}`;
	}).join("\n");
	return {
		next: value.slice(0, lineStart) + nextBlock + value.slice(lineEnd),
		from: lineStart,
		to: lineStart + nextBlock.length
	};
}
function isHttpUrl(value) {
	const text = value.trim();
	if (!/^https?:\/\S+$/i.test(text)) return false;
	try {
		const url = new URL(text);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}
function firstLine(value, max = 80) {
	const line = value.split("\n").map((part) => part.trim()).find(Boolean) ?? "";
	return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
function previewField(field, value) {
	if (field === "checklist" && Array.isArray(value)) {
		if (!value.length) return "Empty checklist";
		return value.map((item) => {
			const row = item;
			return `${row.done ? "[x]" : "[ ]"} ${row.text ?? ""}`;
		}).join("\n");
	}
	if (field === "pinned") return value ? "Pinned" : "Not pinned";
	if (field === "deletedAt") return value ? "In recently deleted" : "Kept";
	if (field === "tag") return String(value || "No tag");
	return String(value ?? "").trim() || "Empty";
}
function fieldLabel(field) {
	if (field === "deletedAt") return "Deleted";
	return field.charAt(0).toUpperCase() + field.slice(1);
}
var NOTE_FIELDS = [
	"title",
	"body",
	"tag",
	"pinned",
	"checklist",
	"deletedAt"
];
var FILE_MAX_BYTES = 41943040;
function makeField(value, now = Date.now()) {
	return {
		value,
		rev: 1,
		baseRev: 1,
		updatedAt: now
	};
}
function writeField(note, field, next) {
	switch (field) {
		case "title":
			note.title = next;
			return;
		case "body":
			note.body = next;
			return;
		case "tag":
			note.tag = next;
			return;
		case "pinned":
			note.pinned = next;
			return;
		case "checklist":
			note.checklist = next;
			return;
		case "deletedAt":
			note.deletedAt = next;
			return;
		default: throw new Error(`Unknown field ${String(field)}`);
	}
}
function valuesEqual(a, b) {
	return JSON.stringify(a) === JSON.stringify(b);
}
function bumpField(field, value, now) {
	if (valuesEqual(field.value, value)) return field;
	return {
		value,
		rev: field.rev + 1,
		baseRev: field.baseRev,
		updatedAt: now
	};
}
function blankNote(id, title, now = Date.now(), inbox = false) {
	return {
		id,
		title: makeField(title, now),
		body: makeField("", now),
		tag: makeField("", now),
		pinned: makeField(false, now),
		checklist: makeField([], now),
		deletedAt: makeField(null, now),
		inbox,
		createdAt: now,
		updatedAt: now,
		lastOpenedAt: null
	};
}
var media_exports = /* @__PURE__ */ __exportAll({
	assertVideoLength: () => assertVideoLength,
	bytesOk: () => bytesOk,
	hashPin: () => hashPin,
	pickAudioMime: () => pickAudioMime,
	pickVideoMime: () => pickVideoMime,
	pinsMatch: () => pinsMatch,
	randomSalt: () => randomSalt,
	readDuration: () => readDuration,
	readImageText: () => readImageText,
	saltFromString: () => saltFromString,
	saltToString: () => saltToString,
	startRecognition: () => startRecognition
});
function pickAudioMime() {
	if (typeof MediaRecorder === "undefined") return "";
	return [
		"audio/webm;codecs=opus",
		"audio/webm",
		"audio/mp4"
	].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}
function pickVideoMime() {
	if (typeof MediaRecorder === "undefined") return "";
	return [
		"video/webm;codecs=vp8,opus",
		"video/webm",
		"video/mp4"
	].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}
function bytesOk(size) {
	return size <= FILE_MAX_BYTES;
}
function readDuration(blob) {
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
			reject(/* @__PURE__ */ new Error("Could not read that video."));
		};
		video.src = url;
	});
}
async function assertVideoLength(blob) {
	const duration = await readDuration(blob);
	if (!Number.isFinite(duration)) throw new Error("Couldn't read the length. Use a clip under 60 seconds.");
	if (duration > 60.25) throw new Error("That video is longer than 60 seconds. Fieldbook only keeps short clips.");
}
async function readImageText(blob) {
	const win = window;
	if (!Boolean(win.TextDetector || win.BarcodeDetector)) return {
		text: "",
		available: false
	};
	try {
		const bitmap = await createImageBitmap(blob);
		const parts = [];
		if (win.TextDetector) {
			const hits = await new win.TextDetector().detect(bitmap);
			for (const hit of hits) if (hit.rawValue) parts.push(hit.rawValue);
		}
		if (win.BarcodeDetector) {
			const hits = await new win.BarcodeDetector().detect(bitmap);
			for (const hit of hits) if (hit.rawValue) parts.push(hit.rawValue);
		}
		bitmap.close();
		return {
			text: [...new Set(parts.map((part) => part.trim()).filter(Boolean))].join("\n"),
			available: true
		};
	} catch {
		return {
			text: "",
			available: true
		};
	}
}
function startRecognition(onText) {
	const win = window;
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
async function hashPin(pin, salt) {
	const encoded = new TextEncoder().encode(pin);
	const bytes = new Uint8Array(salt.byteLength + encoded.byteLength);
	bytes.set(salt, 0);
	bytes.set(encoded, salt.byteLength);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
function randomSalt() {
	const salt = /* @__PURE__ */ new Uint8Array(16);
	crypto.getRandomValues(salt);
	return salt;
}
function saltToString(salt) {
	return btoa(String.fromCharCode(...salt));
}
function saltFromString(value) {
	const binary = atob(value);
	const salt = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) salt[i] = binary.charCodeAt(i);
	return salt;
}
function pinsMatch(a, b) {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}
var DB_NAME = "fieldbook";
var DB_VERSION = 1;
var opening = null;
function request(req) {
	return new Promise((resolve, reject) => {
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function transactionDone(tx) {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onabort = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
		tx.onerror = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
	});
}
function openDb() {
	if (opening) return opening;
	opening = new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains("notes")) db.createObjectStore("notes", { keyPath: "id" });
			if (!db.objectStoreNames.contains("attachments")) db.createObjectStore("attachments", { keyPath: "id" }).createIndex("byNote", "noteId", { unique: false });
			if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs", { keyPath: "id" });
			if (!db.objectStoreNames.contains("conflicts")) db.createObjectStore("conflicts", { keyPath: "id" }).createIndex("byNote", "noteId", { unique: false });
			if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => {
			opening = null;
			reject(req.error ?? /* @__PURE__ */ new Error("Could not open Fieldbook"));
		};
	});
	return opening;
}
async function readAll(storeName) {
	const tx = (await openDb()).transaction(storeName, "readonly");
	const rows = await request(tx.objectStore(storeName).getAll());
	await transactionDone(tx);
	return rows;
}
async function putRow(storeName, value) {
	const tx = (await openDb()).transaction(storeName, "readwrite");
	tx.objectStore(storeName).put(value);
	await transactionDone(tx);
}
async function deleteRow(storeName, key) {
	const tx = (await openDb()).transaction(storeName, "readwrite");
	tx.objectStore(storeName).delete(key);
	await transactionDone(tx);
}
var db = {
	notes: () => readAll("notes"),
	putNote: (note) => putRow("notes", note),
	deleteNote: (id) => deleteRow("notes", id),
	attachments: () => readAll("attachments"),
	putAttachment: (row) => putRow("attachments", row),
	deleteAttachment: (id) => deleteRow("attachments", id),
	conflicts: () => readAll("conflicts"),
	putConflict: (row) => putRow("conflicts", row),
	deleteConflict: (id) => deleteRow("conflicts", id),
	async putBlob(id, blob) {
		await putRow("blobs", {
			id,
			blob
		});
	},
	async getBlob(id) {
		const tx = (await openDb()).transaction("blobs", "readonly");
		const row = await request(tx.objectStore("blobs").get(id));
		await transactionDone(tx);
		return row?.blob ?? null;
	},
	deleteBlob: (id) => deleteRow("blobs", id),
	async getMeta(key) {
		const tx = (await openDb()).transaction("meta", "readonly");
		const row = await request(tx.objectStore("meta").get(key));
		await transactionDone(tx);
		return row ?? null;
	},
	putMeta: (row) => putRow("meta", row),
	deleteMeta: (key) => deleteRow("meta", key)
};
function cloneNote(note) {
	return structuredClone(note);
}
/** Apply one remote copy of a note. Never overwrites a field both sides changed. */
function applyRemoteNote(local, remote, now, nextId) {
	if (!local) {
		const note = cloneNote(remote);
		for (const field of NOTE_FIELDS) {
			const slot = note[field];
			slot.baseRev = slot.rev;
		}
		if (remote.inbox) note.inbox = true;
		return {
			note,
			conflicts: [],
			changed: true
		};
	}
	const note = cloneNote(local);
	const conflicts = [];
	let changed = false;
	for (const field of NOTE_FIELDS) {
		const left = note[field];
		const right = remote[field];
		if (!right) continue;
		if (valuesEqual(left.value, right.value)) {
			const rev = Math.max(left.rev, right.rev);
			if (left.rev !== rev || left.baseRev !== rev) {
				left.rev = rev;
				left.baseRev = rev;
				left.updatedAt = Math.max(left.updatedAt, right.updatedAt);
				changed = true;
			}
			continue;
		}
		if (left.rev === right.baseRev && right.rev > left.rev) {
			writeField(note, field, {
				value: structuredClone(right.value),
				rev: right.rev,
				baseRev: right.rev,
				updatedAt: right.updatedAt
			});
			changed = true;
			continue;
		}
		if (right.rev === left.baseRev && left.rev > left.baseRev) continue;
		conflicts.push({
			id: nextId(),
			noteId: note.id,
			field,
			localValue: structuredClone(left.value),
			localRev: left.rev,
			incomingValue: structuredClone(right.value),
			incomingRev: right.rev,
			incomingBaseRev: right.baseRev,
			incomingUpdatedAt: right.updatedAt,
			createdAt: now
		});
	}
	if (remote.inbox && !note.inbox) {
		note.inbox = true;
		changed = true;
	}
	note.updatedAt = Math.max(note.updatedAt, remote.updatedAt, now);
	return {
		note,
		conflicts,
		changed: changed || conflicts.length > 0
	};
}
function resolveKeepLocal(note, conflict, now) {
	const next = cloneNote(note);
	const slot = next[conflict.field];
	slot.rev = Math.max(slot.rev, conflict.incomingRev) + 1;
	slot.baseRev = conflict.incomingRev;
	slot.updatedAt = now;
	next.updatedAt = now;
	return next;
}
function resolveKeepIncoming(note, conflict, now) {
	const next = cloneNote(note);
	const rev = Math.max(next[conflict.field].rev, conflict.incomingRev) + 1;
	writeField(next, conflict.field, {
		value: structuredClone(conflict.incomingValue),
		rev,
		baseRev: rev,
		updatedAt: now
	});
	next.updatedAt = now;
	return next;
}
function toBlobPart(bytes, type) {
	const copy = new Uint8Array(bytes.byteLength);
	copy.set(bytes);
	return new Blob([copy], { type });
}
async function exportZip(notes, attachments) {
	const files = {};
	const media = {};
	for (const note of notes) files[noteFileName(note)] = strToU8(noteToText(note, attachments));
	for (const att of attachments) {
		if (!att.blobId) continue;
		const blob = await db.getBlob(att.blobId);
		if (!blob) continue;
		const path = mediaPath(att);
		media[att.id] = path;
		files[path] = new Uint8Array(await blob.arrayBuffer());
	}
	files["manifest.json"] = strToU8(JSON.stringify({
		app: "fieldbook",
		version: 1,
		exportedAt: Date.now(),
		notes,
		attachments,
		media
	}, null, 2));
	return toBlobPart(zipSync(files, { level: 6 }), "application/zip");
}
async function readZip(file) {
	const packed = new Uint8Array(await file.arrayBuffer());
	const files = unzipSync(packed);
	const raw = files["manifest.json"];
	if (!raw) throw new Error("This zip has no Fieldbook manifest.");
	const manifest = JSON.parse(strFromU8(raw));
	if (manifest.app !== "fieldbook" || !Array.isArray(manifest.notes)) throw new Error("This zip is not a Fieldbook export.");
	return {
		manifest,
		files
	};
}
function blobFromZip(bytes, mime) {
	return toBlobPart(bytes, mime || "application/octet-stream");
}
var bootPromise = null;
function replaceNote(notes, note) {
	const index = notes.findIndex((row) => row.id === note.id);
	if (index < 0) return [note, ...notes];
	const next = notes.slice();
	next[index] = note;
	return next;
}
async function rememberConflict(conflict, current) {
	const prior = current.find((row) => row.noteId === conflict.noteId && row.field === conflict.field);
	if (!prior) {
		await db.putConflict(conflict);
		return [...current, conflict];
	}
	const next = {
		...prior,
		...conflict,
		id: prior.id
	};
	await db.putConflict(next);
	return current.map((row) => row.id === prior.id ? next : row);
}
async function dropBlobs(attachments, noteId) {
	const doomed = noteId ? attachments.filter((row) => row.noteId === noteId) : attachments;
	for (const row of doomed) {
		const stillUsed = attachments.some((other) => other.blobId && other.blobId === row.blobId && other.id !== row.id);
		if (row.blobId && !stillUsed) await db.deleteBlob(row.blobId);
		await db.deleteAttachment(row.id);
	}
}
var useFieldbook = create((set, get) => ({
	ready: false,
	notes: [],
	attachments: [],
	conflicts: [],
	pinSet: false,
	unlocked: false,
	deviceId: "",
	query: "",
	tag: null,
	kinds: [],
	selected: [],
	openNoteId: null,
	banner: null,
	focusSearch: 0,
	boot: () => {
		if (!bootPromise) bootPromise = (async () => {
			const [notes, attachments, conflicts, pin, device] = await Promise.all([
				db.notes(),
				db.attachments(),
				db.conflicts(),
				db.getMeta("pin"),
				db.getMeta("deviceId")
			]);
			let deviceId = device?.value ?? "";
			if (!deviceId) {
				deviceId = crypto.randomUUID();
				await db.putMeta({
					key: "deviceId",
					value: deviceId
				});
			}
			const now = Date.now();
			const expired = notes.filter((note) => note.deletedAt.value != null && now - note.deletedAt.value > 2592e6);
			let nextNotes = notes;
			let nextAttachments = attachments;
			for (const note of expired) {
				await dropBlobs(nextAttachments, note.id);
				nextAttachments = nextAttachments.filter((row) => row.noteId !== note.id);
				await db.deleteNote(note.id);
				nextNotes = nextNotes.filter((row) => row.id !== note.id);
			}
			set({
				ready: true,
				notes: nextNotes,
				attachments: nextAttachments,
				conflicts,
				pinSet: Boolean(pin?.hash),
				unlocked: !pin?.hash,
				deviceId
			});
		})().catch((error) => {
			bootPromise = null;
			set({
				ready: true,
				banner: error instanceof Error ? error.message : "Fieldbook could not open its notebook."
			});
		});
		return bootPromise;
	},
	setQuery: (query) => set({ query }),
	setTag: (tag) => set({ tag }),
	toggleKind: (kind) => set((state) => ({ kinds: state.kinds.includes(kind) ? state.kinds.filter((item) => item !== kind) : [...state.kinds, kind] })),
	toggleSelected: (id) => set((state) => ({ selected: state.selected.includes(id) ? state.selected.filter((item) => item !== id) : [...state.selected, id] })),
	clearSelected: () => set({ selected: [] }),
	setOpenNoteId: (id) => set({ openNoteId: id }),
	setBanner: (banner) => set({ banner }),
	requestSearchFocus: () => set((state) => ({
		focusSearch: state.focusSearch + 1,
		query: state.query
	})),
	createNote: async (title, inbox = false) => {
		const note = blankNote(crypto.randomUUID(), title.trim(), Date.now(), inbox);
		await db.putNote(note);
		set({ notes: [note, ...get().notes] });
		return note;
	},
	patchNote: async (id, recipe) => {
		const current = get().notes.find((note) => note.id === id);
		if (!current) return;
		const note = structuredClone(current);
		const now = Date.now();
		recipe(note, now);
		note.updatedAt = now;
		await db.putNote(note);
		set({ notes: replaceNote(get().notes, note) });
	},
	touchOpened: async (id) => {
		const current = get().notes.find((note) => note.id === id);
		if (!current) return;
		const note = {
			...current,
			lastOpenedAt: Date.now()
		};
		await db.putNote(note);
		set({ notes: replaceNote(get().notes, note) });
	},
	softDelete: async (ids) => {
		for (const id of ids) await get().patchNote(id, (note, at) => {
			note.deletedAt = bumpField(note.deletedAt, at, at);
			note.inbox = false;
		});
		set({
			selected: get().selected.filter((id) => !ids.includes(id)),
			banner: null
		});
	},
	restore: async (id) => {
		await get().patchNote(id, (note, now) => {
			note.deletedAt = bumpField(note.deletedAt, null, now);
		});
	},
	purgeOne: async (id) => {
		const attachments = get().attachments;
		await dropBlobs(attachments, id);
		await db.deleteNote(id);
		const conflicts = get().conflicts.filter((row) => row.noteId === id);
		for (const row of conflicts) await db.deleteConflict(row.id);
		set({
			notes: get().notes.filter((note) => note.id !== id),
			attachments: get().attachments.filter((row) => row.noteId !== id),
			conflicts: get().conflicts.filter((row) => row.noteId !== id)
		});
	},
	renameTag: async (from, to) => {
		const next = to.trim().replace(/\s+/g, " ").slice(0, 40);
		if (!next || next === from) return;
		const ids = get().notes.filter((note) => note.tag.value === from).map((note) => note.id);
		for (const id of ids) await get().patchNote(id, (note, now) => {
			note.tag = bumpField(note.tag, next, now);
		});
	},
	bulkTag: async (ids, tag) => {
		const next = tag.trim().replace(/\s+/g, " ").slice(0, 40);
		for (const id of ids) await get().patchNote(id, (note, now) => {
			note.tag = bumpField(note.tag, next, now);
			if (next) note.inbox = false;
		});
		set({ selected: [] });
	},
	clearInbox: async (id) => {
		const current = get().notes.find((note) => note.id === id);
		if (!current || !current.inbox) return;
		const note = {
			...current,
			inbox: false,
			updatedAt: Date.now()
		};
		await db.putNote(note);
		set({ notes: replaceNote(get().notes, note) });
	},
	addAttachment: async (input) => {
		const order = get().attachments.filter((row) => row.noteId === input.noteId).reduce((max, row) => Math.max(max, row.order), 0) + 1;
		let blobId = null;
		if (input.blob) {
			blobId = crypto.randomUUID();
			await db.putBlob(blobId, input.blob);
		}
		const row = {
			id: crypto.randomUUID(),
			noteId: input.noteId,
			kind: input.kind,
			name: input.name,
			mime: input.mime,
			size: input.blob?.size ?? 0,
			createdAt: Date.now(),
			order,
			caption: input.caption ?? "",
			transcript: input.transcript ?? "",
			ocrText: input.ocrText ?? "",
			rotation: input.rotation ?? 0,
			linkUrl: input.linkUrl ?? "",
			linkTitle: input.linkTitle ?? "",
			durationMs: input.durationMs ?? null,
			blobId
		};
		await db.putAttachment(row);
		set({ attachments: [...get().attachments, row] });
		await get().patchNote(input.noteId, (note) => {
			note.updatedAt = Date.now();
		});
		return row;
	},
	patchAttachment: async (id, patch) => {
		const current = get().attachments.find((row) => row.id === id);
		if (!current) return;
		const row = {
			...current,
			...patch,
			id: current.id,
			noteId: current.noteId
		};
		await db.putAttachment(row);
		set({ attachments: get().attachments.map((item) => item.id === id ? row : item) });
	},
	removeAttachment: async (id) => {
		const row = get().attachments.find((item) => item.id === id);
		if (!row) return;
		const rest = get().attachments.filter((item) => item.id !== id);
		if (row.blobId && !rest.some((item) => item.blobId === row.blobId)) await db.deleteBlob(row.blobId);
		await db.deleteAttachment(id);
		set({ attachments: rest });
	},
	reorderAttachment: async (id, dir) => {
		const row = get().attachments.find((item) => item.id === id);
		if (!row) return;
		const siblings = get().attachments.filter((item) => item.noteId === row.noteId).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
		const index = siblings.findIndex((item) => item.id === id);
		const swap = siblings[index + dir];
		if (!swap) return;
		const left = {
			...row,
			order: swap.order
		};
		const right = {
			...swap,
			order: row.order
		};
		if (left.order === right.order) {
			left.order = index + dir;
			right.order = index;
		}
		await db.putAttachment(left);
		await db.putAttachment(right);
		set({ attachments: get().attachments.map((item) => {
			if (item.id === left.id) return left;
			if (item.id === right.id) return right;
			return item;
		}) });
	},
	ingestFiles: async (files) => {
		if (!files.length) return null;
		const open = get().openNoteId;
		let noteId = (open ? get().notes.find((note) => note.id === open && note.deletedAt.value == null) : void 0)?.id ?? null;
		if (!noteId) {
			const first = files[0];
			const title = first ? first.name.replace(/\.[^.]+$/, "") || "Inbox" : "Inbox";
			noteId = (await get().createNote(title, true)).id;
		}
		for (const file of files) {
			if (file.size > 41943040) {
				set({ banner: `${file.name} is over 40 MB and was skipped.` });
				continue;
			}
			const kind = file.type.startsWith("image/") ? "photo" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "voice" : "file";
			if (kind === "video") try {
				const { assertVideoLength } = await Promise.resolve().then(() => media_exports);
				await assertVideoLength(file);
			} catch (error) {
				set({ banner: error instanceof Error ? error.message : "That video was skipped." });
				continue;
			}
			const row = await get().addAttachment({
				noteId,
				kind,
				name: file.name || kind,
				mime: file.type || "application/octet-stream",
				blob: file
			});
			if (kind === "photo") {
				const { readImageText } = await Promise.resolve().then(() => media_exports);
				const read = await readImageText(file);
				if (read.text) await get().patchAttachment(row.id, { ocrText: read.text });
			}
		}
		return noteId;
	},
	ingestText: async (text) => {
		const value = text.trim();
		if (!value) return null;
		const { isHttpUrl } = await Promise.resolve().then(() => format_exports);
		const open = get().openNoteId;
		const openNote = open ? get().notes.find((note) => note.id === open && note.deletedAt.value == null) : void 0;
		if (openNote && isHttpUrl(value)) {
			await get().addAttachment({
				noteId: openNote.id,
				kind: "link",
				name: value,
				mime: "text/uri-list",
				linkUrl: value,
				linkTitle: new URL(value).hostname
			});
			return openNote.id;
		}
		if (openNote) {
			await get().patchNote(openNote.id, (note, now) => {
				const body = note.body.value.trim() ? `${note.body.value.replace(/\s*$/, "")}\n\n${value}` : value;
				note.body = bumpField(note.body, body, now);
			});
			return openNote.id;
		}
		if (isHttpUrl(value)) {
			const note = await get().createNote(new URL(value).hostname, true);
			await get().addAttachment({
				noteId: note.id,
				kind: "link",
				name: value,
				mime: "text/uri-list",
				linkUrl: value,
				linkTitle: new URL(value).hostname
			});
			return note.id;
		}
		const { firstLine } = await Promise.resolve().then(() => format_exports);
		const note = await get().createNote(firstLine(value) || "Inbox", true);
		await get().patchNote(note.id, (row, now) => {
			row.body = bumpField(row.body, value, now);
		});
		return note.id;
	},
	unlock: async (pin) => {
		const row = await db.getMeta("pin");
		if (!row) {
			set({
				unlocked: true,
				pinSet: false
			});
			return true;
		}
		const ok = pinsMatch(await hashPin(pin, saltFromString(row.salt)), row.hash);
		if (ok) set({ unlocked: true });
		return ok;
	},
	setPin: async (pin) => {
		const salt = randomSalt();
		const hash = await hashPin(pin, salt);
		await db.putMeta({
			key: "pin",
			salt: saltToString(salt),
			hash
		});
		set({
			pinSet: true,
			unlocked: true
		});
	},
	clearPin: async (pin) => {
		if (!await get().unlock(pin)) return false;
		await db.deleteMeta("pin");
		set({
			pinSet: false,
			unlocked: true
		});
		return true;
	},
	downloadExport: async () => {
		const blob = await exportZip(get().notes, get().attachments);
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `fieldbook-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.zip`;
		link.click();
		URL.revokeObjectURL(url);
	},
	importZipFile: async (file) => {
		const { manifest, files } = await readZip(file);
		let conflicts = get().conflicts;
		let applied = 0;
		const notes = get().notes.slice();
		for (const remote of manifest.notes) {
			const result = applyRemoteNote(notes.find((note) => note.id === remote.id), remote, Date.now(), () => crypto.randomUUID());
			await db.putNote(result.note);
			const index = notes.findIndex((note) => note.id === result.note.id);
			if (index < 0) notes.push(result.note);
			else notes[index] = result.note;
			for (const conflict of result.conflicts) conflicts = await rememberConflict(conflict, conflicts);
			applied += 1;
		}
		let attachments = get().attachments.slice();
		for (const incoming of manifest.attachments ?? []) {
			const path = manifest.media?.[incoming.id];
			const bytes = path ? files[path] : void 0;
			const existing = attachments.find((row) => row.id === incoming.id);
			if (!existing) {
				let blobId = incoming.blobId;
				if (bytes) {
					blobId = blobId || crypto.randomUUID();
					await db.putBlob(blobId, blobFromZip(bytes, incoming.mime));
				}
				const row = {
					...incoming,
					blobId
				};
				await db.putAttachment(row);
				attachments.push(row);
				continue;
			}
			if (bytes && existing.blobId && !await db.getBlob(existing.blobId)) await db.putBlob(existing.blobId, blobFromZip(bytes, incoming.mime));
			const filled = {
				...existing,
				caption: existing.caption || incoming.caption,
				transcript: existing.transcript || incoming.transcript,
				ocrText: existing.ocrText || incoming.ocrText,
				linkTitle: existing.linkTitle || incoming.linkTitle,
				rotation: existing.rotation || incoming.rotation
			};
			if (JSON.stringify(filled) !== JSON.stringify(existing)) {
				await db.putAttachment(filled);
				attachments = attachments.map((row) => row.id === filled.id ? filled : row);
			}
		}
		set({
			notes,
			attachments,
			conflicts,
			banner: conflicts.length > get().conflicts.length ? "Imported. Some fields changed in both copies — choose which to keep." : `Imported ${applied} notes.`
		});
	},
	syncPacket: () => ({
		kind: "fieldbook-sync",
		version: 1,
		deviceId: get().deviceId,
		exportedAt: Date.now(),
		notes: get().notes
	}),
	importSync: async (packet) => {
		if (packet.kind !== "fieldbook-sync" || !Array.isArray(packet.notes)) throw new Error("That file is not a Fieldbook sync packet.");
		let conflicts = get().conflicts;
		const before = conflicts.length;
		const notes = get().notes.slice();
		let applied = 0;
		for (const remote of packet.notes) {
			const local = notes.find((note) => note.id === remote.id);
			const result = applyRemoteNote(local, remote, Date.now(), () => crypto.randomUUID());
			if (result.changed || !local) {
				await db.putNote(result.note);
				const index = notes.findIndex((note) => note.id === result.note.id);
				if (index < 0) notes.push(result.note);
				else notes[index] = result.note;
				applied += 1;
			}
			for (const conflict of result.conflicts) conflicts = await rememberConflict(conflict, conflicts);
		}
		set({
			notes,
			conflicts
		});
		return {
			applied,
			conflicts: conflicts.length - before
		};
	},
	resolveConflict: async (id, choice) => {
		const conflict = get().conflicts.find((row) => row.id === id);
		if (!conflict) return;
		const note = get().notes.find((row) => row.id === conflict.noteId);
		if (!note) {
			await db.deleteConflict(id);
			set({ conflicts: get().conflicts.filter((row) => row.id !== id) });
			return;
		}
		const now = Date.now();
		if (choice === "local") {
			const next = resolveKeepLocal(note, conflict, now);
			await db.putNote(next);
			set({ notes: replaceNote(get().notes, next) });
		} else if (choice === "incoming") {
			const next = resolveKeepIncoming(note, conflict, now);
			await db.putNote(next);
			set({ notes: replaceNote(get().notes, next) });
		} else {
			const copy = structuredClone(note);
			copy.id = crypto.randomUUID();
			copy.createdAt = now;
			copy.updatedAt = now;
			copy.lastOpenedAt = null;
			copy.inbox = false;
			const rev = Math.max(note[conflict.field].rev, conflict.incomingRev) + 1;
			writeField(copy, conflict.field, {
				value: structuredClone(conflict.incomingValue),
				rev,
				baseRev: rev,
				updatedAt: now
			});
			if (conflict.field !== "title") copy.title = {
				...copy.title,
				value: `${copy.title.value || "Untitled"} (other)`,
				rev: copy.title.rev + 1,
				updatedAt: now
			};
			await db.putNote(copy);
			const kept = resolveKeepLocal(note, conflict, now);
			await db.putNote(kept);
			const clones = get().attachments.filter((row) => row.noteId === note.id).map((row) => ({
				...row,
				id: crypto.randomUUID(),
				noteId: copy.id
			}));
			for (const row of clones) await db.putAttachment(row);
			set({
				notes: replaceNote(replaceNote(get().notes, kept), copy),
				attachments: [...get().attachments, ...clones]
			});
		}
		await db.deleteConflict(id);
		set({ conflicts: get().conflicts.filter((row) => row.id !== id) });
	}
}));
var fieldClass = "min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
var iconBtn = "grid size-12 shrink-0 place-items-center rounded-md text-ink hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
function Button({ variant = "quiet", className, type = "button", ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type,
		className: clsx("inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-4 text-base font-medium transition-[transform,background-color,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-50", variant === "primary" && "bg-accent text-accent-fg", variant === "quiet" && "border border-line bg-card text-ink", variant === "ghost" && "bg-transparent text-ink", variant === "danger" && "border border-line bg-card text-danger", className),
		...props
	});
}
function Modal({ title, children, onClose }) {
	(0, import_react.useEffect)(() => {
		function onKey(event) {
			if (event.key === "Escape") onClose();
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 sm:items-center",
		role: "presentation",
		onMouseDown: onClose,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			role: "dialog",
			"aria-modal": "true",
			"aria-label": title,
			className: "max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-card p-4 sm:p-5",
			onMouseDown: (event) => event.stopPropagation(),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-serif text-2xl text-balance",
				children: title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children
			})]
		})
	});
}
function EmptyCopy({ title, body }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "px-4 py-10",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-serif text-2xl text-balance",
			children: title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 max-w-sm text-pretty text-muted",
			children: body
		})]
	});
}
function useWide() {
	const [wide, setWide] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const query = window.matchMedia("(min-width: 1280px)");
		const apply = () => setWide(query.matches);
		apply();
		query.addEventListener("change", apply);
		return () => query.removeEventListener("change", apply);
	}, []);
	return wide;
}
//#endregion
export { useWide as C, useFieldbook as S, pickVideoMime as _, assertVideoLength as a, startRecognition as b, daysLeft as c, fieldClass as d, fieldLabel as f, pickAudioMime as g, iconBtn as h, RichText as i, db as l, formatBytes as m, EmptyCopy as n, bumpField as o, firstLine as p, Modal as r, bytesOk as s, Button as t, displayTitle as u, previewField as v, wrapSelection as w, toggleList as x, readImageText as y };
