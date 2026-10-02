import { J as require_jsx_runtime, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, c as daysLeft, h as iconBtn, n as EmptyCopy, t as Button, u as displayTitle } from "./ui-CXWGuVfM.mjs";
import { S as ArrowLeft } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trash-XgFfFKP5.js
var import_jsx_runtime = require_jsx_runtime();
function TrashPage() {
	const notes = useFieldbook((state) => state.notes);
	const restore = useFieldbook((state) => state.restore);
	const purgeOne = useFieldbook((state) => state.purgeOne);
	const deleted = notes.filter((note) => note.deletedAt.value != null).sort((a, b) => (b.deletedAt.value ?? 0) - (a.deletedAt.value ?? 0));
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
				children: "Recently deleted"
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "px-4 pt-2 text-pretty text-muted",
			children: "Notes stay here for 30 days, then they are removed from this device."
		}),
		deleted.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "mt-4",
			children: deleted.map((note) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "flex flex-wrap items-center gap-2 border-b border-line px-4 py-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate font-medium",
							children: displayTitle(note)
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm text-muted tabular-nums",
							children: [daysLeft(note.deletedAt.value ?? Date.now()), " days left"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						onClick: () => void restore(note.id),
						children: "Restore"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "danger",
						onClick: () => void purgeOne(note.id),
						children: "Delete now"
					})
				]
			}, note.id))
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
			title: "Nothing deleted.",
			body: "Deleted notes wait here for 30 days."
		})
	] });
}
//#endregion
export { TrashPage as component };
