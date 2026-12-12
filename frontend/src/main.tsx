import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import "./lib/progress"; // registers window.KatasProgress
import { getKata } from "./lib/content";
import { requestedKata } from "./lib/skillzengine-bridge";

// ?se_kata=<id> names the kata to open. Set the route before the first render, so no
// other kata flashes first.
const wanted = requestedKata();
if (wanted && getKata(wanted) && /^#?\/?$/.test(window.location.hash)) {
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/kata/${wanted}`);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
