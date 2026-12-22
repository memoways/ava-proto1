import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeAnalyticsFromStoredConsent } from "./services/privacyConsent";
import { isFramedByStranger, renderFramedNotice } from "./lib/frameGuard";

const root = document.getElementById("root")!;
if (isFramedByStranger(window)) {
  renderFramedNotice(root, window.location.href);
} else {
  initializeAnalyticsFromStoredConsent();
  createRoot(root).render(<App />);
}
