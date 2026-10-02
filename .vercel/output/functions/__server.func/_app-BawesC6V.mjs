import { i as __toESM } from "./_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, b as Link, g as Outlet, p as useRouterState, x as useNavigate } from "./_libs/@tanstack/react-router+[...].mjs";
import { C as useWide, S as useFieldbook, u as displayTitle } from "./_ssr/ui-CXWGuVfM.mjs";
import { i as pinnedNotes, s as tagCounts } from "./_ssr/search-Dp1rqF0d.mjs";
import { a as Search, f as Inbox, g as Delete, s as Plus } from "./_libs/lucide-react.mjs";
import { t as NoteBrowser } from "./_ssr/note-list-D1szqHEo.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/_app-BawesC6V.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var KEYS = [
	"1",
	"2",
	"3",
	"4",
	"5",
	"6",
	"7",
	"8",
	"9",
	"",
	"0",
	"del"
];
function LockScreen() {
	const unlock = useFieldbook((state) => state.unlock);
	const [pin, setPin] = (0, import_react.useState)("");
	const [error, setError] = (0, import_react.useState)(false);
	const [busy, setBusy] = (0, import_react.useState)(false);
	function push(key) {
		setError(false);
		if (key === "del") {
			setPin((value) => value.slice(0, -1));
			return;
		}
		setPin((value) => value.length >= 8 ? value : value + key);
	}
	async function submit() {
		if (pin.length < 4 || busy) return;
		setBusy(true);
		const ok = await unlock(pin);
		setBusy(false);
		if (!ok) {
			setError(true);
			setPin("");
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-serif text-4xl",
				children: "Fieldbook"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-muted",
				children: "This book is locked."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: `mt-6 flex h-8 gap-2 ${error ? "field-shake" : ""}`,
				"aria-live": "polite",
				children: Array.from({ length: Math.max(pin.length, 4) }).map((_, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `size-3 rounded-full ${index < pin.length ? "bg-ink" : "border border-line"}` }, index))
			}),
			error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-danger",
				children: "Wrong PIN."
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm text-muted",
				children: "The PIN is stored as a hash on this device."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-6 grid grid-cols-3 gap-2",
				children: KEYS.map((key) => key === "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}, "gap") : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "grid min-h-14 place-items-center rounded-lg border border-line bg-card text-xl font-medium",
					onClick: () => push(key),
					"aria-label": key === "del" ? "Delete digit" : key,
					children: key === "del" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Delete, { "aria-hidden": "true" }) : key
				}, key))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "mt-4 min-h-12 rounded-md bg-accent font-medium text-accent-fg disabled:opacity-50",
				disabled: pin.length < 4 || busy,
				onClick: () => void submit(),
				children: "Unlock"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				className: "sr-only",
				inputMode: "numeric",
				autoComplete: "off",
				"aria-label": "PIN",
				value: pin,
				onChange: (event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))
			})
		]
	});
}
function Sidebar() {
	const navigate = useNavigate();
	const notes = useFieldbook((state) => state.notes);
	const tag = useFieldbook((state) => state.tag);
	const setTag = useFieldbook((state) => state.setTag);
	const renameTag = useFieldbook((state) => state.renameTag);
	const tags = tagCounts(notes);
	const pinned = pinnedNotes(notes);
	const [editing, setEditing] = (0, import_react.useState)(null);
	const [draft, setDraft] = (0, import_react.useState)("");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		className: "sticky top-0 hidden h-dvh w-72 shrink-0 flex-col overflow-y-auto border-r border-line px-4 py-6 lg:flex",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				className: "font-serif text-3xl leading-none",
				onClick: () => setTag(null),
				children: "Fieldbook"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-muted",
				children: "Facts you will need again."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-sm font-medium text-muted",
				children: "Tags"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "mt-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: `flex min-h-12 w-full items-center rounded-md px-2 text-left ${tag === null ? "bg-card font-medium" : ""}`,
						onClick: () => {
							setTag(null);
							navigate({ to: "/" });
						},
						children: "All notes"
					}) }),
					tags.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "mt-1",
						children: editing === item.tag ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("form", {
							onSubmit: (event) => {
								event.preventDefault();
								renameTag(item.tag, draft);
								setEditing(null);
							},
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: "min-h-12 w-full rounded-md border border-line bg-card px-2",
								value: draft,
								"aria-label": `Rename ${item.tag}`,
								autoFocus: true,
								onChange: (event) => setDraft(event.target.value),
								onBlur: () => {
									renameTag(item.tag, draft);
									setEditing(null);
								}
							})
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: `flex min-h-12 min-w-0 flex-1 items-center justify-between rounded-md px-2 text-left ${tag === item.tag ? "bg-card font-medium" : ""}`,
								onClick: () => {
									setTag(item.tag);
									navigate({ to: "/" });
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "truncate",
									children: item.tag
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "tabular-nums text-muted",
									children: item.count
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "min-h-12 px-2 text-sm text-muted",
								onClick: () => {
									setEditing(item.tag);
									setDraft(item.tag);
								},
								children: "Rename"
							})]
						})
					}, item.tag)),
					!tags.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "px-2 pt-2 text-sm text-muted",
						children: "Tags show up when a note has one."
					}) : null
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-sm font-medium text-muted",
				children: "Pinned"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "mt-2",
				children: [pinned.map((note) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/note/$noteId",
					params: { noteId: note.id },
					className: "flex min-h-12 items-center truncate rounded-md px-2",
					children: displayTitle(note)
				}) }, note.id)), !pinned.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "px-2 text-sm text-muted",
					children: "Pin anything you need in a hurry."
				}) : null]
			})
		]
	});
}
function AppShell() {
	const ready = useFieldbook((state) => state.ready);
	const pinSet = useFieldbook((state) => state.pinSet);
	const unlocked = useFieldbook((state) => state.unlocked);
	const boot = useFieldbook((state) => state.boot);
	const banner = useFieldbook((state) => state.banner);
	const setBanner = useFieldbook((state) => state.setBanner);
	const conflicts = useFieldbook((state) => state.conflicts);
	const inboxCount = useFieldbook((state) => state.notes.filter((note) => note.inbox && note.deletedAt.value == null).length);
	const path = useRouterState({ select: (state) => state.location.pathname });
	const navigate = useNavigate();
	const navigateRef = (0, import_react.useRef)(navigate);
	navigateRef.current = navigate;
	const wide = useWide();
	const [dragging, setDragging] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		boot();
		if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
	}, [boot]);
	(0, import_react.useEffect)(() => {
		if (!ready || pinSet && !unlocked) return;
		function typingTarget(target) {
			if (!(target instanceof HTMLElement)) return false;
			return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
		}
		async function openIfNeeded(id) {
			if (!id) return;
			if (id === useFieldbook.getState().openNoteId) return;
			await navigateRef.current({
				to: "/note/$noteId",
				params: { noteId: id }
			});
		}
		function onPaste(event) {
			const files = Array.from(event.clipboardData?.files ?? []);
			if (files.length) {
				event.preventDefault();
				useFieldbook.getState().ingestFiles(files).then((id) => openIfNeeded(id));
				return;
			}
			if (typingTarget(event.target)) return;
			const text = event.clipboardData?.getData("text/plain") ?? "";
			if (!text.trim()) return;
			event.preventDefault();
			useFieldbook.getState().ingestText(text).then((id) => openIfNeeded(id));
		}
		function onDragOver(event) {
			if (![...event.dataTransfer?.types ?? []].includes("Files")) return;
			event.preventDefault();
			setDragging(true);
		}
		function onDrop(event) {
			setDragging(false);
			const files = Array.from(event.dataTransfer?.files ?? []);
			if (!files.length) return;
			event.preventDefault();
			useFieldbook.getState().ingestFiles(files).then((id) => openIfNeeded(id));
		}
		function onKey(event) {
			if (event.metaKey || event.ctrlKey || event.altKey || typingTarget(event.target)) return;
			if (event.key === "/") {
				event.preventDefault();
				useFieldbook.getState().requestSearchFocus();
				if (path !== "/") navigateRef.current({ to: "/" });
			}
			if (event.key.toLowerCase() === "n") {
				event.preventDefault();
				navigateRef.current({ to: "/new" });
			}
		}
		window.addEventListener("paste", onPaste);
		window.addEventListener("dragover", onDragOver);
		window.addEventListener("drop", onDrop);
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("paste", onPaste);
			window.removeEventListener("dragover", onDragOver);
			window.removeEventListener("drop", onDrop);
			window.removeEventListener("keydown", onKey);
		};
	}, [
		ready,
		pinSet,
		unlocked,
		path
	]);
	if (pinSet && !unlocked) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LockScreen, {});
	const showList = path === "/" || path.startsWith("/note/");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-dvh bg-paper text-ink",
		children: [
			conflicts.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/conflicts",
				className: "block border-b border-line bg-card px-4 py-3 text-sm",
				children: [conflicts.length === 1 ? "1 field changed in two places." : `${conflicts.length} fields changed in two places.`, " Choose which to keep. Nothing was overwritten."]
			}) : null,
			banner ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3 text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: banner }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "min-h-11 shrink-0 px-2 font-medium",
					onClick: () => setBanner(null),
					children: "Dismiss"
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-auto flex w-full max-w-7xl items-start",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sidebar, {}),
					wide && showList ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "sticky top-0 hidden h-dvh w-80 shrink-0 overflow-y-auto border-r border-line xl:block",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteBrowser, {})
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
						className: "pad-nav min-w-0 flex-1",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "dock fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper lg:hidden",
				"aria-label": "Primary",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto grid max-w-lg grid-cols-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/",
							className: "flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium",
							"aria-label": "Search",
							onClick: () => useFieldbook.getState().requestSearchFocus(),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { "aria-hidden": "true" }), "Search"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/new",
							className: "flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium",
							"aria-label": "New note",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { "aria-hidden": "true" }), "New"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/inbox",
							className: "relative flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium",
							"aria-label": "Inbox",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Inbox, { "aria-hidden": "true" }),
								"Inbox",
								inboxCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "absolute right-6 top-1 tabular-nums text-xs",
									children: inboxCount
								}) : null
							]
						})
					]
				})
			}),
			dragging ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pointer-events-none fixed inset-4 z-30 grid place-items-center rounded-xl border border-line bg-paper",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "px-6 text-center font-serif text-3xl text-balance",
					children: "Drop a photo, file, or clip"
				})
			}) : null
		]
	});
}
var SplitComponent = AppShell;
//#endregion
export { SplitComponent as component };
