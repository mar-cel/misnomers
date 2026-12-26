import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { connect } from "../firebaseRoomService";
import { startLook } from "../look";
import "../styles.css";
import { DebugScreen } from "./DebugScreen";

startLook();
createRoot(document.getElementById("root")!).render(
  <StrictMode><DebugScreen connect={connect} /></StrictMode>,
);
