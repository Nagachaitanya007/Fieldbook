import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, d as fieldClass } from "./ui-CXWGuVfM.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/new-C7Kq_L7g.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function NewNotePage() {
	const navigate = useNavigate();
	const createNote = useFieldbook((state) => state.createNote);
	const [title, setTitle] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const ref = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		ref.current?.focus();
	}, []);
	async function save() {
		const name = title.trim();
		if (!name || busy) return;
		setBusy(true);
		const note = await createNote(name);
		await navigate({
			to: "/note/$noteId",
			params: { noteId: note.id }
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col justify-center px-5 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm font-medium text-muted",
				children: "New note"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-2 font-serif text-4xl text-balance",
				children: "Name the fact"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-pretty text-muted",
				children: "Then write it, or photograph the label."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "mt-6",
				onSubmit: (event) => {
					event.preventDefault();
					save();
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "sr-only",
						htmlFor: "new-title",
						children: "Title"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "new-title",
						ref,
						className: `${fieldClass} min-h-14 font-serif text-2xl`,
						value: title,
						placeholder: "Boiler serial, gate code, filter size",
						onChange: (event) => setTitle(event.target.value)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						className: "mt-4 min-h-12 rounded-md bg-accent px-4 font-medium text-accent-fg disabled:opacity-50",
						disabled: !title.trim() || busy,
						children: "Continue"
					})
				]
			})
		]
	});
}
//#endregion
export { NewNotePage as component };
