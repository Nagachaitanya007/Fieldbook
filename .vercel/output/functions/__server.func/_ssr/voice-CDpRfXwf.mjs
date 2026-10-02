import { i as __toESM } from "../_runtime.mjs";
import { J as require_jsx_runtime, Y as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as clsx } from "../_libs/clsx.mjs";
import { S as useFieldbook, b as startRecognition, g as pickAudioMime } from "./ui-CXWGuVfM.mjs";
import { l as Mic } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/voice-CDpRfXwf.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function VoiceHold({ label, hint, onClip }) {
	const setBanner = useFieldbook((state) => state.setBanner);
	const [live, setLive] = (0, import_react.useState)("");
	const [recording, setRecording] = (0, import_react.useState)(false);
	const recorder = (0, import_react.useRef)(null);
	const chunks = (0, import_react.useRef)([]);
	const recognition = (0, import_react.useRef)(null);
	const transcript = (0, import_react.useRef)("");
	const stopRequested = (0, import_react.useRef)(false);
	const starting = (0, import_react.useRef)(false);
	async function finish() {
		const media = recorder.current;
		recognition.current?.stop();
		recognition.current = null;
		if (!media) {
			setRecording(false);
			return;
		}
		const mime = media.mimeType || "audio/webm";
		const blob = await new Promise((resolve) => {
			media.onstop = () => resolve(new Blob(chunks.current, { type: mime }));
			if (media.state !== "inactive") media.stop();
			else resolve(new Blob(chunks.current, { type: mime }));
		});
		media.stream.getTracks().forEach((track) => track.stop());
		recorder.current = null;
		setRecording(false);
		const said = transcript.current.trim();
		setLive("");
		transcript.current = "";
		if (blob.size > 0) await onClip(blob, said, mime);
	}
	async function start(event) {
		if (event.button !== 0 || starting.current || recorder.current) return;
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		stopRequested.current = false;
		starting.current = true;
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			if (stopRequested.current) {
				stream.getTracks().forEach((track) => track.stop());
				return;
			}
			const mime = pickAudioMime();
			const media = new MediaRecorder(stream, mime ? { mimeType: mime } : void 0);
			chunks.current = [];
			media.ondataavailable = (ev) => {
				if (ev.data.size) chunks.current.push(ev.data);
			};
			media.start();
			recorder.current = media;
			transcript.current = "";
			setLive("");
			recognition.current = startRecognition((text) => {
				transcript.current = text;
				setLive(text);
			});
			setRecording(true);
			if (stopRequested.current) await finish();
		} catch {
			setBanner("Microphone is blocked. Allow it to leave a voice note.");
		} finally {
			starting.current = false;
		}
	}
	function stop() {
		stopRequested.current = true;
		if (recorder.current) finish();
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: clsx("flex min-h-16 w-full items-center justify-center gap-3 rounded-lg border border-line bg-accent px-4 text-lg font-medium text-accent-fg", recording && "rec-pulse"),
			"aria-pressed": recording,
			onPointerDown: (event) => void start(event),
			onPointerUp: stop,
			onPointerCancel: stop,
			onContextMenu: (event) => event.preventDefault(),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { "aria-hidden": "true" }), recording ? "Listening…" : label]
		}),
		hint && !recording ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-sm text-muted",
			children: hint
		}) : null,
		recording ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 min-h-6 text-sm text-pretty text-ink",
			children: live || "Release to keep the clip. You can fix the transcript after."
		}) : null
	] });
}
//#endregion
export { VoiceHold as t };
