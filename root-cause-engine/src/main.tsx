import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { installApiHeaders } from "./lib/api";
import "@fontsource-variable/martian-mono/wdth.css";
import "./index.css";

// Every call to our own /api carries the anti-forgery header (the session itself is an HttpOnly cookie).
installApiHeaders();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
