import { J as require_jsx_runtime, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, h as iconBtn, n as EmptyCopy } from "./ui-CXWGuVfM.mjs";
import { o as sortHome, r as isActive } from "./search-Dp1rqF0d.mjs";
import { S as ArrowLeft } from "../_libs/lucide-react.mjs";
import { n as NoteRows } from "./note-list-D1szqHEo.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/inbox-BZY-J8Ey.js
var import_jsx_runtime = require_jsx_runtime();
function InboxPage() {
	const notes = useFieldbook((state) => state.notes);
	const rows = sortHome(notes.filter((note) => note.inbox && isActive(note)), "");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "flex items-center gap-2 px-2 pt-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				"aria-label": "Back",
				className: iconBtn,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {})
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-serif text-3xl",
				children: "Inbox"
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "px-4 pt-2 text-pretty text-muted",
			children: "Paste or drop a photo, PDF, link, or sentence while no note is open. It lands here."
		}),
		rows.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mt-4",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteRows, {
				notes: rows,
				query: ""
			})
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
			title: "Inbox is clear.",
			body: "Share something in, or paste it. Fieldbook will hold it until you file it."
		})
	] });
}
//#endregion
export { InboxPage as component };
