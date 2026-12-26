import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connectToFirebase } from "./firebaseRoomService";
import { CONNECTION_ERROR } from "./roomService";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

root.render(<main><p>Connecting…</p></main>);
try {
  // The emulators run on the computer that serves this page.
  const service = await connectToFirebase(location.hostname);
  root.render(<StrictMode><App service={service} /></StrictMode>);
} catch (error) {
  console.error(error);
  root.render(<main><p role="alert">{CONNECTION_ERROR}</p></main>);
}
