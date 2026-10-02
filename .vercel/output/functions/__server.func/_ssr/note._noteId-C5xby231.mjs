import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, _ as pickVideoMime, a as assertVideoLength, d as fieldClass, h as iconBtn, i as RichText, l as db, m as formatBytes, o as bumpField, r as Modal, s as bytesOk, t as Button, u as displayTitle, w as wrapSelection, x as toggleList, y as readImageText } from "./ui-CXWGuVfM.mjs";
import { s as tagCounts, t as attachmentsFor } from "./search-Dp1rqF0d.mjs";
import { S as ArrowLeft, _ as ChevronRight, b as Camera, c as Pin, d as Link2, h as FileText, m as ImagePlus, o as RotateCw, r as Trash2, t as Video, u as List, v as ChevronLeft, x as Bold, y as Check } from "../_libs/lucide-react.mjs";
import { t as VoiceHold } from "./voice-CDpRfXwf.mjs";
import { t as formatDistanceToNow } from "../_libs/date-fns.mjs";
import { t as ConflictCards } from "./conflicts-B-a5iYL-.mjs";
import { n as Route } from "./router-BkcXox1O.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/note._noteId-C5xby231.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function useBlobUrl(blobId) {
	const [url, setUrl] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		if (!blobId) return;
		let dead = false;
		let current = "";
		db.getBlob(blobId).then((blob) => {
			if (!blob || dead) return;
			current = URL.createObjectURL(blob);
			setUrl(current);
		});
		return () => {
			dead = true;
			if (current) URL.revokeObjectURL(current);
		};
	}, [blobId]);
	return url;
}
function PhotoCard({ row }) {
	const url = useBlobUrl(row.blobId);
	const patch = useFieldbook((state) => state.patchAttachment);
	const remove = useFieldbook((state) => state.removeAttachment);
	const reorder = useFieldbook((state) => state.reorderAttachment);
	const [open, setOpen] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "overflow-hidden rounded-lg border border-line bg-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "block w-full bg-paper",
				onClick: () => setOpen(true),
				"aria-label": `Open ${row.name}`,
				children: url ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: url,
					alt: row.caption || row.name,
					className: "aspect-square w-full object-cover",
					style: { transform: `rotate(${row.rotation}deg)` }
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid aspect-square place-items-center text-sm text-muted",
					children: "Photo"
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2 p-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						className: fieldClass,
						value: row.caption,
						placeholder: "Caption",
						"aria-label": "Caption",
						onChange: (event) => void patch(row.id, { caption: event.target.value })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
						className: `${fieldClass} min-h-20 py-2`,
						value: row.ocrText,
						placeholder: "Text in this photo, for search",
						"aria-label": "Text in this photo",
						onChange: (event) => void patch(row.id, { ocrText: event.target.value })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: "Typed or read on this device. Used for search."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: iconBtn,
								"aria-label": "Rotate",
								onClick: () => void patch(row.id, { rotation: (row.rotation + 90) % 360 }),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCw, {})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: iconBtn,
								"aria-label": "Move earlier",
								onClick: () => void reorder(row.id, -1),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, {})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: iconBtn,
								"aria-label": "Move later",
								onClick: () => void reorder(row.id, 1),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, {})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: iconBtn,
								"aria-label": "Remove photo",
								onClick: () => void remove(row.id),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
							})
						]
					})
				]
			}),
			open && url ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Modal, {
				title: row.caption || "Photo",
				onClose: () => setOpen(false),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: url,
					alt: row.caption || row.name,
					className: "max-h-[60dvh] w-full rounded-md object-contain",
					style: { transform: `rotate(${row.rotation}deg)` }
				}), row.ocrText ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 whitespace-pre-wrap text-pretty",
					children: row.ocrText
				}) : null]
			}) : null
		]
	});
}
function VoiceCard({ row }) {
	const url = useBlobUrl(row.blobId);
	const patch = useFieldbook((state) => state.patchAttachment);
	const remove = useFieldbook((state) => state.removeAttachment);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-lg border border-line bg-card p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm font-medium",
				children: "Voice"
			}),
			url ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("audio", {
				controls: true,
				src: url,
				className: "mt-2 w-full"
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
				className: "mt-3 block text-sm text-muted",
				htmlFor: `tr-${row.id}`,
				children: "Transcript"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
				id: `tr-${row.id}`,
				className: `${fieldClass} mt-1 min-h-24 py-2`,
				value: row.transcript,
				placeholder: "Fix the words so search can find them",
				onChange: (event) => void patch(row.id, { transcript: event.target.value })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: `${iconBtn} mt-1 text-danger`,
				"aria-label": "Remove voice clip",
				onClick: () => void remove(row.id),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
			})
		]
	});
}
function VideoCard({ row }) {
	const url = useBlobUrl(row.blobId);
	const remove = useFieldbook((state) => state.removeAttachment);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-lg border border-line bg-card p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm font-medium",
				children: "Video"
			}),
			url ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
				controls: true,
				playsInline: true,
				src: url,
				className: "mt-2 max-h-80 w-full rounded-md bg-ink"
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-muted",
				children: "Playback only. Clips stay under 60 seconds."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: `${iconBtn} text-danger`,
				"aria-label": "Remove video",
				onClick: () => void remove(row.id),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
			})
		]
	});
}
function FileCard({ row }) {
	const url = useBlobUrl(row.blobId);
	const remove = useFieldbook((state) => state.removeAttachment);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "flex items-center gap-2 rounded-lg border border-line bg-card p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { "aria-hidden": "true" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0 flex-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "truncate font-medium",
					children: row.name
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted tabular-nums",
					children: formatBytes(row.size)
				})]
			}),
			url ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
				className: "grid size-12 place-items-center rounded-md",
				href: url,
				download: row.name,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "sr-only",
					children: "Download"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { "aria-hidden": "true" })]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: iconBtn,
				"aria-label": "Remove file",
				onClick: () => void remove(row.id),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
			})
		]
	});
}
function LinkCard({ row }) {
	const patch = useFieldbook((state) => state.patchAttachment);
	const remove = useFieldbook((state) => state.removeAttachment);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-lg border border-line bg-card p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
				className: "break-all font-medium underline decoration-line underline-offset-4",
				href: row.linkUrl,
				target: "_blank",
				rel: "noreferrer",
				children: row.linkTitle || row.linkUrl
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				className: `${fieldClass} mt-2`,
				value: row.linkTitle,
				"aria-label": "Link title",
				placeholder: "Link title",
				onChange: (event) => void patch(row.id, { linkTitle: event.target.value })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: `${iconBtn} text-danger`,
				"aria-label": "Remove link",
				onClick: () => void remove(row.id),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
			})
		]
	});
}
function AttachmentList({ noteId, rows }) {
	const add = useFieldbook((state) => state.addAttachment);
	const patch = useFieldbook((state) => state.patchAttachment);
	const setBanner = useFieldbook((state) => state.setBanner);
	const photoRef = (0, import_react.useRef)(null);
	const cameraRef = (0, import_react.useRef)(null);
	const videoRef = (0, import_react.useRef)(null);
	const fileRef = (0, import_react.useRef)(null);
	const [linkOpen, setLinkOpen] = (0, import_react.useState)(false);
	const [linkUrl, setLinkUrl] = (0, import_react.useState)("");
	const [linkTitle, setLinkTitle] = (0, import_react.useState)("");
	const [recording, setRecording] = (0, import_react.useState)(false);
	const previewRef = (0, import_react.useRef)(null);
	const recorder = (0, import_react.useRef)(null);
	const chunks = (0, import_react.useRef)([]);
	const stopTimer = (0, import_react.useRef)(null);
	async function addFiles(list, forced) {
		if (!list?.length) return;
		for (const file of Array.from(list)) {
			if (!bytesOk(file.size)) {
				setBanner(`${file.name} is over 40 MB.`);
				continue;
			}
			const kind = forced ?? (file.type.startsWith("image/") ? "photo" : file.type.startsWith("video/") ? "video" : "file");
			if (kind === "video") try {
				await assertVideoLength(file);
			} catch (error) {
				setBanner(error instanceof Error ? error.message : "That video was skipped.");
				continue;
			}
			const row = await add({
				noteId,
				kind,
				name: file.name || kind,
				mime: file.type || "application/octet-stream",
				blob: file,
				durationMs: kind === "video" ? null : null
			});
			if (kind === "photo") {
				const read = await readImageText(file);
				if (read.text) await patch(row.id, { ocrText: read.text });
				else if (!read.available) setBanner("This browser has no on-device text reader. Type the label so search can find it.");
			}
		}
	}
	async function stopVideo() {
		if (stopTimer.current) window.clearTimeout(stopTimer.current);
		const media = recorder.current;
		if (!media) return;
		const mime = media.mimeType || "video/webm";
		const blob = await new Promise((resolve) => {
			media.onstop = () => resolve(new Blob(chunks.current, { type: mime }));
			if (media.state !== "inactive") media.stop();
			else resolve(new Blob(chunks.current, { type: mime }));
		});
		media.stream.getTracks().forEach((track) => track.stop());
		recorder.current = null;
		setRecording(false);
		if (previewRef.current) previewRef.current.srcObject = null;
		if (!blob.size) return;
		await add({
			noteId,
			kind: "video",
			name: mime.includes("mp4") ? "clip.mp4" : "clip.webm",
			mime,
			blob,
			durationMs: Math.min(60, 60) * 1e3
		});
	}
	async function startVideo() {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				video: true,
				audio: true
			});
			if (previewRef.current) previewRef.current.srcObject = stream;
			const mime = pickVideoMime();
			const media = new MediaRecorder(stream, mime ? { mimeType: mime } : void 0);
			chunks.current = [];
			media.ondataavailable = (ev) => {
				if (ev.data.size) chunks.current.push(ev.data);
			};
			media.start();
			recorder.current = media;
			setRecording(true);
			stopTimer.current = window.setTimeout(() => void stopVideo(), 6e4);
		} catch {
			setBanner("Camera is blocked. You can still pick a video file under 60 seconds.");
		}
	}
	function saveLink() {
		const url = linkUrl.trim();
		try {
			const parsed = new URL(url);
			if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("bad");
			add({
				noteId,
				kind: "link",
				name: linkTitle.trim() || parsed.hostname,
				mime: "text/uri-list",
				linkUrl: parsed.toString(),
				linkTitle: linkTitle.trim() || parsed.hostname
			});
			setLinkOpen(false);
			setLinkUrl("");
			setLinkTitle("");
		} catch {
			setBanner("Enter a full http or https link.");
		}
	}
	const photos = rows.filter((row) => row.kind === "photo");
	const rest = rows.filter((row) => row.kind !== "photo");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "mt-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-serif text-2xl",
				children: "Attachments"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-3 flex flex-wrap gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => photoRef.current?.click(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { "aria-hidden": "true" }), " Photos"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => cameraRef.current?.click(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { "aria-hidden": "true" }), " Camera"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => videoRef.current?.click(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Video, { "aria-hidden": "true" }), " Video file"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => void startVideo(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Video, { "aria-hidden": "true" }), " Record 60s"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => fileRef.current?.click(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { "aria-hidden": "true" }), " File"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						onClick: () => setLinkOpen(true),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { "aria-hidden": "true" }), " Link"]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: photoRef,
				className: "sr-only",
				tabIndex: -1,
				type: "file",
				accept: "image/*",
				multiple: true,
				onChange: (event) => void addFiles(event.target.files, "photo")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: cameraRef,
				className: "sr-only",
				tabIndex: -1,
				type: "file",
				accept: "image/*",
				capture: "environment",
				onChange: (event) => void addFiles(event.target.files, "photo")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: videoRef,
				className: "sr-only",
				tabIndex: -1,
				type: "file",
				accept: "video/*",
				onChange: (event) => void addFiles(event.target.files, "video")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: fileRef,
				className: "sr-only",
				tabIndex: -1,
				type: "file",
				multiple: true,
				onChange: (event) => void addFiles(event.target.files)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VoiceHold, {
					label: "Hold to add a voice clip",
					onClip: async (blob, transcript, mime) => {
						await add({
							noteId,
							kind: "voice",
							name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
							mime,
							blob,
							transcript
						});
					}
				})
			}),
			recording ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-3 rounded-lg border border-line bg-card p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm font-medium",
					children: "Recording. Stops at 60 seconds."
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					className: "mt-3",
					variant: "primary",
					onClick: () => void stopVideo(),
					children: "Stop"
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
				ref: previewRef,
				autoPlay: true,
				muted: true,
				playsInline: true,
				className: recording ? "mt-3 max-h-64 w-full rounded-md bg-ink" : "hidden"
			}),
			photos.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2",
				children: photos.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhotoCard, { row }, row.id))
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 space-y-3",
				children: rest.map((row) => {
					if (row.kind === "voice") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VoiceCard, { row }, row.id);
					if (row.kind === "video") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VideoCard, { row }, row.id);
					if (row.kind === "link") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkCard, { row }, row.id);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileCard, { row }, row.id);
				})
			}),
			linkOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Modal, {
				title: "Add a link",
				onClose: () => setLinkOpen(false),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-sm text-muted",
						htmlFor: "link-url",
						children: "URL"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "link-url",
						className: `${fieldClass} mt-1`,
						value: linkUrl,
						onChange: (event) => setLinkUrl(event.target.value),
						placeholder: "https://",
						inputMode: "url"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "mt-3 block text-sm text-muted",
						htmlFor: "link-title",
						children: "Title"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "link-title",
						className: `${fieldClass} mt-1`,
						value: linkTitle,
						onChange: (event) => setLinkTitle(event.target.value),
						placeholder: "What it is"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						className: "mt-4",
						variant: "primary",
						onClick: saveLink,
						children: "Save link"
					})
				]
			}) : null
		]
	});
}
function Editor({ noteId }) {
	const notes = useFieldbook((state) => state.notes);
	const attachments = useFieldbook((state) => state.attachments);
	const patchNote = useFieldbook((state) => state.patchNote);
	const touchOpened = useFieldbook((state) => state.touchOpened);
	const setOpenNoteId = useFieldbook((state) => state.setOpenNoteId);
	const softDelete = useFieldbook((state) => state.softDelete);
	const restore = useFieldbook((state) => state.restore);
	const clearInbox = useFieldbook((state) => state.clearInbox);
	const note = notes.find((item) => item.id === noteId);
	const rows = (0, import_react.useMemo)(() => note ? attachmentsFor(attachments, note.id) : [], [attachments, note]);
	const tags = tagCounts(notes);
	const [title, setTitle] = (0, import_react.useState)(note?.title.value ?? "");
	const [body, setBody] = (0, import_react.useState)(note?.body.value ?? "");
	const [mode, setMode] = (0, import_react.useState)(note?.body.value ? "read" : "write");
	const [confirmDelete, setConfirmDelete] = (0, import_react.useState)(false);
	const bodyRef = (0, import_react.useRef)(null);
	const titleCommitted = (0, import_react.useRef)(note?.title.value ?? "");
	const bodyCommitted = (0, import_react.useRef)(note?.body.value ?? "");
	const titleDraft = (0, import_react.useRef)(title);
	const bodyDraft = (0, import_react.useRef)(body);
	const chain = (0, import_react.useRef)(Promise.resolve());
	titleDraft.current = title;
	bodyDraft.current = body;
	(0, import_react.useEffect)(() => {
		setOpenNoteId(noteId);
		touchOpened(noteId);
		return () => {
			setOpenNoteId(null);
			const pendingTitle = titleDraft.current;
			const pendingBody = bodyDraft.current;
			if (pendingTitle === titleCommitted.current && pendingBody === bodyCommitted.current) return;
			useFieldbook.getState().patchNote(noteId, (row, now) => {
				if (pendingTitle !== titleCommitted.current) row.title = bumpField(row.title, pendingTitle, now);
				if (pendingBody !== bodyCommitted.current) row.body = bumpField(row.body, pendingBody, now);
			});
		};
	}, [
		noteId,
		setOpenNoteId,
		touchOpened
	]);
	(0, import_react.useEffect)(() => {
		if (!note) return;
		if (note.title.value !== titleCommitted.current && note.title.value !== titleDraft.current) {
			titleCommitted.current = note.title.value;
			setTitle(note.title.value);
		}
		if (note.body.value !== bodyCommitted.current && note.body.value !== bodyDraft.current) {
			bodyCommitted.current = note.body.value;
			setBody(note.body.value);
		}
	}, [note]);
	(0, import_react.useEffect)(() => {
		const handle = window.setTimeout(() => {
			const nextTitle = titleDraft.current;
			const nextBody = bodyDraft.current;
			chain.current = chain.current.then(async () => {
				if (nextTitle === titleCommitted.current && nextBody === bodyCommitted.current) return;
				titleCommitted.current = nextTitle;
				bodyCommitted.current = nextBody;
				await useFieldbook.getState().patchNote(noteId, (row, now) => {
					row.title = bumpField(row.title, nextTitle, now);
					row.body = bumpField(row.body, nextBody, now);
				});
			});
		}, 350);
		return () => window.clearTimeout(handle);
	}, [
		title,
		body,
		noteId
	]);
	if (!note) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "px-5 py-10",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-serif text-3xl",
			children: "That note is gone."
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
			to: "/",
			className: "mt-4 inline-flex min-h-12 items-center font-medium",
			children: "Back to search"
		})]
	});
	function applyBody(next, from, to) {
		setBody(next);
		requestAnimationFrame(() => {
			const el = bodyRef.current;
			if (!el) return;
			el.focus();
			el.setSelectionRange(from, to);
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "mx-auto w-full max-w-3xl px-4 py-4 lg:px-8 lg:py-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center gap-1",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						"aria-label": "Back",
						className: `${iconBtn} xl:hidden`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: iconBtn,
						"aria-pressed": note.pinned.value,
						"aria-label": note.pinned.value ? "Unpin" : "Pin",
						onClick: () => void patchNote(note.id, (row, now) => {
							row.pinned = bumpField(row.pinned, !row.pinned.value, now);
						}),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pin, { className: note.pinned.value ? "fill-current" : "" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "ml-auto text-sm text-muted tabular-nums",
						children: formatDistanceToNow(note.updatedAt, { addSuffix: true })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: iconBtn,
						"aria-label": "Delete note",
						onClick: () => setConfirmDelete(true),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
					})
				]
			}),
			note.deletedAt.value ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "This note is in recently deleted." }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					variant: "primary",
					onClick: () => void restore(note.id),
					children: "Restore"
				})]
			}) : null,
			note.inbox ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Inbox. File it when it has a place." }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					variant: "primary",
					onClick: () => void clearInbox(note.id),
					children: "File it"
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConflictCards, { noteId: note.id })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				className: "mt-4 w-full bg-transparent font-serif text-4xl leading-tight text-balance outline-none placeholder:text-muted",
				value: title,
				"aria-label": "Title",
				placeholder: "Name the fact",
				onChange: (event) => setTitle(event.target.value)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
				className: "mt-4 block text-sm text-muted",
				htmlFor: "note-tag",
				children: "Tag"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				id: "note-tag",
				className: `${fieldClass} mt-1 max-w-xs`,
				list: "fieldbook-tags",
				value: note.tag.value,
				placeholder: "One tag",
				onChange: (event) => {
					const value = event.target.value.replace(/\s+/g, " ").slice(0, 40);
					patchNote(note.id, (row, now) => {
						row.tag = bumpField(row.tag, value, now);
						if (value.trim()) row.inbox = false;
					});
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
				id: "fieldbook-tags",
				children: tags.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: item.tag }, item.tag))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-6 flex flex-wrap items-center gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: mode === "write" ? "primary" : "quiet",
						onClick: () => setMode("write"),
						children: "Write"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: mode === "read" ? "primary" : "quiet",
						onClick: () => setMode("read"),
						children: "Read"
					}),
					mode === "write" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: iconBtn,
						"aria-label": "Bold",
						onClick: () => {
							const el = bodyRef.current;
							if (!el) return;
							const wrapped = wrapSelection(body, el.selectionStart, el.selectionEnd);
							applyBody(wrapped.next, wrapped.from, wrapped.to);
						},
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bold, {})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: iconBtn,
						"aria-label": "List",
						onClick: () => {
							const el = bodyRef.current;
							if (!el) return;
							const listed = toggleList(body, el.selectionStart, el.selectionEnd);
							applyBody(listed.next, listed.from, listed.to);
						},
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(List, {})
					})] }) : null
				]
			}),
			mode === "write" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
				ref: bodyRef,
				className: `${fieldClass} mt-3 min-h-48 py-3 leading-relaxed`,
				value: body,
				"aria-label": "Body",
				placeholder: "The fact. Sizes, what you did, what to ask for next time.",
				onChange: (event) => setBody(event.target.value)
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "mt-3 w-full rounded-lg border border-line bg-card p-4 text-left",
				onClick: () => setMode("write"),
				children: body.trim() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RichText, { text: body }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-muted",
					children: "Nothing written yet."
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-serif text-2xl",
						children: "Checklist"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-3 space-y-2",
						children: note.checklist.value.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: iconBtn,
									"aria-pressed": item.done,
									"aria-label": item.done ? "Mark not done" : "Mark done",
									onClick: () => void patchNote(note.id, (row, now) => {
										row.checklist = bumpField(row.checklist, row.checklist.value.map((entry) => entry.id === item.id ? {
											...entry,
											done: !entry.done
										} : entry), now);
									}),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `grid size-5 place-items-center rounded-sm border border-ink ${item.done ? "bg-accent text-accent-fg" : ""}`,
										children: item.done ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "size-3.5" }) : null
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									className: `${fieldClass} min-w-0 flex-1 ${item.done ? "text-muted line-through" : ""}`,
									value: item.text,
									"aria-label": "Checklist item",
									onChange: (event) => {
										const text = event.target.value;
										patchNote(note.id, (row, now) => {
											row.checklist = bumpField(row.checklist, row.checklist.value.map((entry) => entry.id === item.id ? {
												...entry,
												text
											} : entry), now);
										});
									}
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: iconBtn,
									"aria-label": "Remove item",
									onClick: () => void patchNote(note.id, (row, now) => {
										row.checklist = bumpField(row.checklist, row.checklist.value.filter((entry) => entry.id !== item.id), now);
									}),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
								})
							]
						}, item.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						className: "mt-3",
						onClick: () => void patchNote(note.id, (row, now) => {
							row.checklist = bumpField(row.checklist, [...row.checklist.value, {
								id: crypto.randomUUID(),
								text: "",
								done: false
							}], now);
						}),
						children: "Add item"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AttachmentList, {
				noteId: note.id,
				rows
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-8 text-sm text-muted tabular-nums",
				children: ["Created ", new Date(note.createdAt).toLocaleString()]
			}),
			confirmDelete ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Modal, {
				title: "Delete this note?",
				onClose: () => setConfirmDelete(false),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-pretty",
					children: ["It stays in recently deleted for 30 days. ", displayTitle(note)]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "danger",
						onClick: () => {
							softDelete([note.id]);
							setConfirmDelete(false);
						},
						children: "Delete"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						onClick: () => setConfirmDelete(false),
						children: "Cancel"
					})]
				})]
			}) : null
		]
	});
}
function NotePage() {
	const { noteId } = Route.useParams();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Editor, { noteId });
}
//#endregion
export { NotePage as component };
