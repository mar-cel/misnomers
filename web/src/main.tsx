import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { createFakeRoomService } from "./fakeRoomService";
import "./styles.css";

// Piece 3 swaps the fake for Firebase here.
const service = createFakeRoomService();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App service={service} />
  </StrictMode>,
);
