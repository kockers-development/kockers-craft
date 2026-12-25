import { createRoot } from "react-dom/client";
import { Agentation } from "agentation";

function mountAgentation(): void {
  if (document.getElementById("agentation-dev-root")) return;
  const host = document.createElement("div");
  host.id = "agentation-dev-root";
  document.body.appendChild(host);
  const style = document.createElement("style");
  style.textContent = "body:has(.volume__pane:not(.is-away) .volume__book) > [data-agentation-portal] { display: none !important; }";
  document.head.appendChild(style);
  createRoot(host).render(
    <Agentation appName="Kockers Craft" endpoint="http://127.0.0.1:4747" />,
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountAgentation, { once: true });
} else {
  mountAgentation();
}
