import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connectToEmulators, connectToFirebase } from "./firebaseRoomService";
import { CONNECTION_ERROR } from "./roomService";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

root.render(<main><p>Connecting…</p></main>);
try {
  // Like a debug build. In `npm run dev`, the emulators run on the computer that serves this page.
  const service = import.meta.env.DEV
    ? await connectToEmulators(location.hostname)
    : await connectToFirebase();
  root.render(<StrictMode><App service={service} /></StrictMode>);
} catch (error) {
  console.error(error);
  root.render(<main><p role="alert">{CONNECTION_ERROR}</p></main>);
}
