import { J as require_jsx_runtime, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, h as iconBtn, n as EmptyCopy } from "./ui-CXWGuVfM.mjs";
import { S as ArrowLeft } from "../_libs/lucide-react.mjs";
import { t as ConflictCards } from "./conflicts-B-a5iYL-.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/conflicts-DqbPJ8Pd.js
var import_jsx_runtime = require_jsx_runtime();
function ConflictsPage() {
	const count = useFieldbook((state) => state.conflicts.length);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "px-4 py-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/",
					"aria-label": "Back",
					className: iconBtn,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-serif text-3xl",
					children: "Choose a copy"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 max-w-xl text-pretty text-muted",
				children: "If the same note field changes in two places, Fieldbook keeps both and waits. It never overwrites one with the other."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children: count ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConflictCards, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyCopy, {
					title: "No choices waiting.",
					body: "A sync packet or an imported zip will ask here if a field diverged."
				})
			})
		]
	});
}
//#endregion
export { ConflictsPage as component };
