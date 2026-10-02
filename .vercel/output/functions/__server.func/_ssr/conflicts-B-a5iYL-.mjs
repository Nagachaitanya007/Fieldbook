import { J as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, f as fieldLabel, t as Button, v as previewField } from "./ui-CXWGuVfM.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/conflicts-B-a5iYL-.js
var import_jsx_runtime = require_jsx_runtime();
function ConflictCards({ noteId }) {
	const conflicts = useFieldbook((state) => state.conflicts);
	const notes = useFieldbook((state) => state.notes);
	const resolve = useFieldbook((state) => state.resolveConflict);
	const rows = noteId ? conflicts.filter((row) => row.noteId === noteId) : conflicts;
	if (!rows.length) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "space-y-3",
		children: rows.map((conflict) => {
			const note = notes.find((item) => item.id === conflict.noteId);
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: "rounded-lg border border-line bg-card p-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
						className: "font-medium",
						children: [fieldLabel(conflict.field), note ? ` · ${note.title.value || "Untitled"}` : ""]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-muted",
						children: "This field changed in two places. Both copies are kept until you choose. Nothing was overwritten."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 grid gap-3 sm:grid-cols-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
							className: "whitespace-pre-wrap rounded-md border border-line bg-paper p-3 text-sm",
							children: previewField(conflict.field, conflict.localValue)
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
							className: "whitespace-pre-wrap rounded-md border border-line bg-paper p-3 text-sm",
							children: previewField(conflict.field, conflict.incomingValue)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex flex-wrap gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								variant: "primary",
								onClick: () => void resolve(conflict.id, "local"),
								children: "Keep this copy"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								onClick: () => void resolve(conflict.id, "incoming"),
								children: "Use the other"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								onClick: () => void resolve(conflict.id, "both"),
								children: "Keep both"
							})
						]
					})
				]
			}, conflict.id);
		})
	});
}
//#endregion
export { ConflictCards as t };
