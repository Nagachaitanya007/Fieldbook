import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, b as Link, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, d as fieldClass, h as iconBtn, n as EmptyCopy } from "./ui-CXWGuVfM.mjs";
import { s as tagCounts } from "./search-Dp1rqF0d.mjs";
import { S as ArrowLeft } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/tags-xTkK10nC.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function TagsPage() {
	const navigate = useNavigate();
	const notes = useFieldbook((state) => state.notes);
	const setTag = useFieldbook((state) => state.setTag);
	const renameTag = useFieldbook((state) => state.renameTag);
	const tags = tagCounts(notes);
	const [drafts, setDrafts] = (0, import_react.useState)({});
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
				children: "Tags"
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "px-4 pt-2 text-pretty text-muted",
			children: "One tag per note. Renaming updates every note that uses it."
		}),
		tags.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "mt-4",
			children: tags.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "border-b border-line px-4 py-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "flex min-h-12 w-full items-center justify-between text-left",
					onClick: () => {
						setTag(item.tag);
						navigate({ to: "/" });
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-medium",
						children: item.tag
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "tabular-nums text-muted",
						children: item.count
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					className: "mt-2 flex gap-2",
					onSubmit: (event) => {
						event.preventDefault();
						const next = drafts[item.tag] ?? item.tag;
						renameTag(item.tag, next);
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						className: fieldClass,
						"aria-label": `Rename ${item.tag}`,
						value: drafts[item.tag] ?? item.tag,
						onChange: (event) => setDrafts((current) => ({
							...current,
							[item.tag]: event.target.value
						}))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						className: "min-h-12 shrink-0 rounded-md border border-line bg-card px-4 font-medium",
						children: "Rename"
					})]
				})]
			}, item.tag))
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
			title: "No tags yet.",
			body: "Add one tag on a note when you want to find that kind of fact again."
		})
	] });
}
//#endregion
export { TagsPage as component };
