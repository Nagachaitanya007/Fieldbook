import { J as require_jsx_runtime, b as Link } from "./_libs/@tanstack/react-router+[...].mjs";
import { C as useWide } from "./_ssr/ui-CXWGuVfM.mjs";
import { t as NoteBrowser } from "./_ssr/note-list-D1szqHEo.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/_app-BCEFhuoy.js
var import_jsx_runtime = require_jsx_runtime();
function HomePage() {
	if (useWide()) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-dvh flex-col justify-center px-8 py-10 lg:px-12",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-xl font-serif text-4xl text-balance",
				children: "Type the fact, or photograph the label."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 max-w-md text-pretty text-muted",
				children: "Search the list, or start with a title. Paste a photo, PDF, link, or sentence and it files itself."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/new",
				className: "mt-6 inline-flex min-h-12 w-fit items-center rounded-md bg-accent px-4 font-medium text-accent-fg",
				children: "New note"
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteBrowser, { hero: true });
}
//#endregion
export { HomePage as component };
