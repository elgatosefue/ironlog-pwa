import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);

// window.claude only exists in the Claude preview, where service workers are not allowed.
if ("serviceWorker" in navigator && !window.claude) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
}
