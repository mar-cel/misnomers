import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { connect } from "../firebaseRoomService";
import "../styles.css";
import { DebugScreen } from "./DebugScreen";

createRoot(document.getElementById("root")!).render(
  <StrictMode><DebugScreen connect={connect} /></StrictMode>,
);
