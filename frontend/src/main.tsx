import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/App";
import "@/styles/index.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Elemento raiz #root não encontrado no documento.");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
