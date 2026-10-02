import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, b as Link, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, d as fieldClass, n as EmptyCopy, p as firstLine, r as Modal, t as Button, u as displayTitle } from "./ui-CXWGuVfM.mjs";
import { a as snippet, n as filterNotes, o as sortHome, s as tagCounts, t as attachmentsFor } from "./search-Dp1rqF0d.mjs";
import { c as Pin, f as Inbox, h as FileText, i as Settings, l as Mic, p as Image, r as Trash2, t as Video, y as Check } from "../_libs/lucide-react.mjs";
import { t as VoiceHold } from "./voice-CDpRfXwf.mjs";
import { t as formatDistanceToNow } from "../_libs/date-fns.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/note-list-D1szqHEo.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var KINDS = [
	{
		id: "voice",
		label: "Voice"
	},
	{
		id: "photo",
		label: "Photo"
	},
	{
		id: "video",
		label: "Video"
	},
	{
		id: "file",
		label: "File"
	}
];
function KindIcon({ noteId }) {
	const attachments = useFieldbook((state) => state.attachments);
	const rows = attachmentsFor(attachments, noteId);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "inline-flex items-center gap-1 text-muted",
		children: [
			rows.some((row) => row.kind === "voice") ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
				className: "size-4",
				"aria-label": "Has voice"
			}) : null,
			rows.some((row) => row.kind === "photo") ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, {
				className: "size-4",
				"aria-label": "Has photo"
			}) : null,
			rows.some((row) => row.kind === "video") ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Video, {
				className: "size-4",
				"aria-label": "Has video"
			}) : null,
			rows.some((row) => row.kind === "file") ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, {
				className: "size-4",
				"aria-label": "Has file"
			}) : null
		]
	});
}
function NoteRows({ notes, query }) {
	const attachments = useFieldbook((state) => state.attachments);
	const selected = useFieldbook((state) => state.selected);
	const toggleSelected = useFieldbook((state) => state.toggleSelected);
	if (!notes.length) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { children: notes.map((note) => {
		const rows = attachmentsFor(attachments, note.id);
		const on = selected.includes(note.id);
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: "flex items-stretch border-b border-line",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "hidden w-12 shrink-0 place-items-center lg:grid",
				"aria-pressed": on,
				"aria-label": on ? "Deselect note" : "Select note",
				onClick: () => toggleSelected(note.id),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: `grid size-5 place-items-center rounded-sm border ${on ? "border-accent bg-accent text-accent-fg" : "border-line"}`,
					children: on ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "size-3.5" }) : null
				})
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/note/$noteId",
				params: { noteId: note.id },
				className: "flex min-h-16 min-w-0 flex-1 flex-col justify-center py-3 pr-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex items-center gap-2",
						children: [note.pinned.value ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pin, {
							className: "size-4 shrink-0",
							"aria-label": "Pinned"
						}) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate font-medium",
							children: displayTitle(note)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted",
						children: [
							note.tag.value ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: note.tag.value }) : null,
							note.inbox ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Inbox" }) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "tabular-nums",
								children: formatDistanceToNow(note.lastOpenedAt ?? note.updatedAt, { addSuffix: true })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KindIcon, { noteId: note.id })
						]
					}),
					snippet(note, rows, query) ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "mt-1 line-clamp-2 text-sm text-pretty text-muted",
						children: snippet(note, rows, query)
					}) : null
				]
			})]
		}, note.id);
	}) });
}
function NoteBrowser({ hero = false }) {
	const navigate = useNavigate();
	const notes = useFieldbook((state) => state.notes);
	const attachments = useFieldbook((state) => state.attachments);
	const query = useFieldbook((state) => state.query);
	const tag = useFieldbook((state) => state.tag);
	const kinds = useFieldbook((state) => state.kinds);
	const setQuery = useFieldbook((state) => state.setQuery);
	const setTag = useFieldbook((state) => state.setTag);
	const toggleKind = useFieldbook((state) => state.toggleKind);
	const selected = useFieldbook((state) => state.selected);
	const clearSelected = useFieldbook((state) => state.clearSelected);
	const bulkTag = useFieldbook((state) => state.bulkTag);
	const softDelete = useFieldbook((state) => state.softDelete);
	const createNote = useFieldbook((state) => state.createNote);
	const addAttachment = useFieldbook((state) => state.addAttachment);
	const focusSearch = useFieldbook((state) => state.focusSearch);
	const inputRef = (0, import_react.useRef)(null);
	const [tagDraft, setTagDraft] = (0, import_react.useState)("");
	const [confirm, setConfirm] = (0, import_react.useState)(false);
	const tags = tagCounts(notes);
	(0, import_react.useEffect)(() => {
		if (focusSearch) inputRef.current?.focus();
	}, [focusSearch]);
	const filtered = (0, import_react.useMemo)(() => sortHome(filterNotes(notes, attachments, {
		query,
		tag,
		kinds
	}), query), [
		notes,
		attachments,
		query,
		tag,
		kinds
	]);
	const pinned = !query.trim() ? filtered.filter((note) => note.pinned.value) : [];
	const opened = !query.trim() ? filtered.filter((note) => !note.pinned.value) : filtered;
	const activeCount = notes.filter((note) => note.deletedAt.value == null).length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-full flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-start justify-between gap-3 px-4 pt-5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: hero ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-serif text-4xl leading-none text-balance",
					children: "Fieldbook"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-muted",
					children: "Facts you will need again."
				})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-serif text-2xl",
					children: "Notes"
				}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/trash",
						"aria-label": "Recently deleted",
						className: "grid size-12 place-items-center rounded-md",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/settings",
						"aria-label": "Settings",
						className: "grid size-12 place-items-center rounded-md",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, {})
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 pt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					className: "sr-only",
					htmlFor: hero ? "search-hero" : "search-col",
					children: "Search notes"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					id: hero ? "search-hero" : "search-col",
					ref: inputRef,
					className: `${fieldClass} min-h-14 text-lg`,
					type: "search",
					enterKeyHint: "search",
					placeholder: "Search a size, a serial, a name",
					value: query,
					onChange: (event) => setQuery(event.target.value)
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "px-4 pt-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VoiceHold, {
					label: "Hold to talk",
					hint: "A voice note, plus a transcript you can fix.",
					onClip: async (blob, transcript, mime) => {
						const title = firstLine(transcript, 60) || "Voice note";
						const note = await createNote(title);
						await addAttachment({
							noteId: note.id,
							kind: "voice",
							name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
							mime,
							blob,
							transcript
						});
						navigate({
							to: "/note/$noteId",
							params: { noteId: note.id }
						});
					}
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex gap-2 overflow-x-auto px-4 pt-3",
				children: KINDS.map((item) => {
					const on = kinds.includes(item.id);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-pressed": on,
						className: `min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${on ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`,
						onClick: () => toggleKind(item.id),
						children: item.label
					}, item.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex gap-2 overflow-x-auto px-4 pt-2 xl:hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: `min-h-11 shrink-0 rounded-full border px-4 text-sm ${tag === null ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`,
						onClick: () => setTag(null),
						children: "All tags"
					}),
					tags.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: `min-h-11 shrink-0 rounded-full border px-4 text-sm ${tag === item.tag ? "border-accent bg-accent text-accent-fg" : "border-line bg-card"}`,
						onClick: () => setTag(tag === item.tag ? null : item.tag),
						children: [item.tag, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "ml-2 tabular-nums",
							children: item.count
						})]
					}, item.tag)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/tags",
						className: "grid min-h-11 shrink-0 place-items-center rounded-full border border-line bg-card px-4 text-sm",
						children: "Rename"
					})
				]
			}),
			selected.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-4 mt-3 hidden flex-col gap-2 rounded-lg border border-line bg-card p-3 lg:flex",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "font-medium tabular-nums",
					children: [selected.length, " selected"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							className: `${fieldClass} max-w-xs`,
							list: "bulk-tags",
							value: tagDraft,
							placeholder: "Tag",
							"aria-label": "Tag for selected notes",
							onChange: (event) => setTagDraft(event.target.value)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
							id: "bulk-tags",
							children: tags.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: item.tag }, item.tag))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "primary",
							onClick: () => {
								bulkTag(selected, tagDraft);
								setTagDraft("");
							},
							children: "Apply tag"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "danger",
							onClick: () => setConfirm(true),
							children: "Delete"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							onClick: clearSelected,
							children: "Clear"
						})
					]
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children: activeCount === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
					title: "Nothing filed yet.",
					body: "Type the fact, or photograph the label."
				}) : filtered.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
					title: "No match.",
					body: "Try a serial, a caption, or the words from a voice note."
				}) : query.trim() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteRows, {
					notes: filtered,
					query
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [pinned.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "px-4 pb-1 text-sm font-medium text-muted",
					children: "Pinned"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteRows, {
					notes: pinned,
					query: ""
				})] }) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "px-4 pb-1 pt-4 text-sm font-medium text-muted",
					children: "Last opened"
				}), opened.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteRows, {
					notes: opened,
					query: ""
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "px-4 text-sm text-muted",
					children: "Open a note and it will settle here."
				})] })] })
			}),
			activeCount === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "px-4 pb-6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/new",
					className: "inline-flex min-h-12 items-center justify-center rounded-md bg-accent px-4 font-medium text-accent-fg",
					children: "New note"
				})
			}) : null,
			hero ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "px-4 pb-4 text-sm text-muted",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/inbox",
					className: "inline-flex min-h-11 items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Inbox, {
						className: "size-4",
						"aria-hidden": "true"
					}), " Inbox"]
				})
			}) : null,
			confirm ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Modal, {
				title: "Delete selected notes?",
				onClose: () => setConfirm(false),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "They stay in recently deleted for 30 days." }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "danger",
						onClick: () => {
							softDelete(selected);
							setConfirm(false);
						},
						children: "Delete"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						onClick: () => setConfirm(false),
						children: "Cancel"
					})]
				})]
			}) : null
		]
	});
}
//#endregion
export { NoteRows as n, NoteBrowser as t };
