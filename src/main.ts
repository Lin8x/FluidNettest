import "./ui/styles.css";
import "./ui/atlas.css";
// Picks the layout from the window size before the first paint.
import "./ui/layout.svelte";
import { mount } from "svelte";
import App from "./ui/App.svelte";
import { initI18n } from "./i18n";

await initI18n();
const app = mount(App, { target: document.getElementById("app")! });

// Offline support and background updates for the web app and PWA (not the desktop/mobile apps,
// which carry their files inside the app).
if (import.meta.env.PROD && "serviceWorker" in navigator && !("__TAURI_INTERNALS__" in window) && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => undefined);
}

export default app;
