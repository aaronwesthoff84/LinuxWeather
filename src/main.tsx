import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { TrayPopup } from "./ui/components/TrayPopup";
import { ErrorBoundary } from "./ui/components/ErrorBoundary";
import "./index.css";

const isTrayView =
  new URLSearchParams(window.location.search).get("view") === "tray";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isTrayView ? <TrayPopup standalone /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);
