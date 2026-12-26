import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connect } from "./firebaseRoomService";
import { startLook } from "./look";
import { CONNECTION_ERROR } from "./roomService";
import "./styles.css";

startLook();
const root = createRoot(document.getElementById("root")!);

root.render(<main><p>Connecting…</p></main>);
try {
  const service = await connect();
  root.render(<StrictMode><App service={service} /></StrictMode>);
} catch (error) {
  console.error(error);
  root.render(<main><p role="alert">{CONNECTION_ERROR}</p></main>);
}
