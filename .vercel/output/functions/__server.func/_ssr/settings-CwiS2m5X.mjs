import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { S as useFieldbook, d as fieldClass, h as iconBtn, t as Button } from "./ui-CXWGuVfM.mjs";
import { S as ArrowLeft } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/settings-CwiS2m5X.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function SettingsPage() {
	const pinSet = useFieldbook((state) => state.pinSet);
	const setPin = useFieldbook((state) => state.setPin);
	const clearPin = useFieldbook((state) => state.clearPin);
	const downloadExport = useFieldbook((state) => state.downloadExport);
	const importZipFile = useFieldbook((state) => state.importZipFile);
	const syncPacket = useFieldbook((state) => state.syncPacket);
	const importSync = useFieldbook((state) => state.importSync);
	const setBanner = useFieldbook((state) => state.setBanner);
	const [pin, setPinValue] = (0, import_react.useState)("");
	const [confirm, setConfirm] = (0, import_react.useState)("");
	const [current, setCurrent] = (0, import_react.useState)("");
	const [message, setMessage] = (0, import_react.useState)("");
	const zipRef = (0, import_react.useRef)(null);
	const syncRef = (0, import_react.useRef)(null);
	async function savePin() {
		if (!/^\d{4,8}$/.test(pin) || pin !== confirm) {
			setMessage("Use 4 to 8 digits, and enter them twice.");
			return;
		}
		await setPin(pin);
		setPinValue("");
		setConfirm("");
		setMessage("Fieldbook will ask for this PIN the next time it opens.");
	}
	async function removePin() {
		const ok = await clearPin(current);
		setMessage(ok ? "PIN removed." : "That PIN did not match.");
		if (ok) setCurrent("");
	}
	function downloadPacket() {
		const packet = syncPacket();
		const blob = new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "fieldbook-sync.json";
		link.click();
		URL.revokeObjectURL(url);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto w-full max-w-2xl px-4 py-4",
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
					children: "Settings"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-pretty text-muted",
				children: "Fieldbook stays in this browser. Notes, photos, and voice clips are not uploaded."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8 border-t border-line pt-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-serif text-2xl",
						children: "App lock"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-pretty text-muted",
						children: "A PIN stored only as a hash. It is not a password manager, and it is not your account."
					}),
					pinSet ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						className: "mt-4 space-y-3",
						onSubmit: (event) => {
							event.preventDefault();
							removePin();
						},
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							className: fieldClass,
							inputMode: "numeric",
							autoComplete: "off",
							"aria-label": "Current PIN",
							placeholder: "Current PIN",
							value: current,
							onChange: (event) => setCurrent(event.target.value.replace(/\D/g, "").slice(0, 8))
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							type: "submit",
							variant: "danger",
							children: "Remove PIN"
						})]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						className: "mt-4 space-y-3",
						onSubmit: (event) => {
							event.preventDefault();
							savePin();
						},
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: fieldClass,
								inputMode: "numeric",
								autoComplete: "off",
								"aria-label": "New PIN",
								placeholder: "New PIN",
								value: pin,
								onChange: (event) => setPinValue(event.target.value.replace(/\D/g, "").slice(0, 8))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: fieldClass,
								inputMode: "numeric",
								autoComplete: "off",
								"aria-label": "Confirm PIN",
								placeholder: "Confirm PIN",
								value: confirm,
								onChange: (event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 8))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								type: "submit",
								variant: "primary",
								children: "Set PIN"
							})
						]
					}),
					message ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm",
						children: message
					}) : null
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8 border-t border-line pt-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-serif text-2xl",
						children: "Export and import"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-pretty text-muted",
						children: "A zip with one text file per note, plus the photos, clips, and files. Importing it back uses the same conflict rule as sync."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 flex flex-wrap gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "primary",
							onClick: () => void downloadExport(),
							children: "Export zip"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							onClick: () => zipRef.current?.click(),
							children: "Import zip"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: zipRef,
						className: "sr-only",
						type: "file",
						accept: "application/zip,.zip",
						onChange: (event) => {
							const file = event.target.files?.[0];
							event.target.value = "";
							if (!file) return;
							importZipFile(file).catch((error) => {
								setBanner(error instanceof Error ? error.message : "Could not import that zip.");
							});
						}
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8 border-t border-line pt-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-serif text-2xl",
						children: "Sync stub"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-pretty text-muted",
						children: "No server. A packet moves note text between two copies of Fieldbook. If the same field changed in both, both versions are kept and you are asked. Media still travels in the zip."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 flex flex-wrap gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							onClick: downloadPacket,
							children: "Download packet"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							onClick: () => syncRef.current?.click(),
							children: "Apply packet"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: syncRef,
						className: "sr-only",
						type: "file",
						accept: "application/json,.json",
						onChange: (event) => {
							const file = event.target.files?.[0];
							event.target.value = "";
							if (!file) return;
							file.text().then(async (raw) => {
								const packet = JSON.parse(raw);
								const result = await importSync(packet);
								setBanner(result.conflicts ? `Applied ${result.applied} notes. ${result.conflicts} field${result.conflicts === 1 ? "" : "s"} need a choice.` : `Applied ${result.applied} notes.`);
							}).catch((error) => {
								setBanner(error instanceof Error ? error.message : "Could not read that packet.");
							});
						}
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8 border-t border-line pt-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-serif text-2xl",
						children: "Also"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex flex-col items-start gap-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/tags",
								className: "inline-flex min-h-12 items-center font-medium",
								children: "Rename tags"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/trash",
								className: "inline-flex min-h-12 items-center font-medium",
								children: "Recently deleted"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/conflicts",
								className: "inline-flex min-h-12 items-center font-medium",
								children: "Field choices"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-4 text-sm text-pretty text-muted",
						children: "Install Fieldbook from the browser menu to keep it on your home screen. It opens offline after that."
					})
				]
			})
		]
	});
}
//#endregion
export { SettingsPage as component };
