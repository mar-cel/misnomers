import { useEffect, useState } from "react";
import { CreateScreen } from "./CreateScreen";
import { NameScreen } from "./NameScreen";
import { OpenLinkScreen } from "./OpenLinkScreen";
import { RoomScreen } from "./RoomScreen";
import type { RoomService } from "./roomService";
import { StartScreen } from "./StartScreen";
import { useSoundUnlock } from "./turnOverAlert";

type Step =
  | { screen: "start" }
  | { screen: "create" }
  | { screen: "link"; code: string }
  | { screen: "name"; code: string }
  | { screen: "room"; code: string };

export function App({ service }: { service: RoomService }) {
  const [step, setStep] = useState<Step>(firstStep);
  useSoundUnlock();

  // Keeps the code in the address (…/#FROG), like SavedStateHandle: it survives a refresh.
  const code = "code" in step ? step.code : undefined;
  useEffect(() => {
    history.replaceState(code ? history.state : null, "", code ? `#${code}` : location.pathname);
  }, [code]);

  const openRoom = (code: string, joined: boolean) =>
    setStep({ screen: joined ? "room" : "name", code });
  const goToStart = () => setStep({ screen: "start" });

  switch (step.screen) {
    case "start":
      return (
        <StartScreen
          service={service}
          onRoomFound={openRoom}
          onCreate={() => setStep({ screen: "create" })}
        />
      );
    case "create":
      return (
        <CreateScreen
          service={service}
          onCreated={(code) => openRoom(code, false)}
          onBack={goToStart}
        />
      );
    case "link":
      return (
        <OpenLinkScreen
          service={service}
          code={step.code}
          onRoomFound={openRoom}
          onBack={goToStart}
        />
      );
    case "name":
      return (
        <NameScreen
          service={service}
          code={step.code}
          onBack={goToStart}
          onJoined={() => openRoom(step.code, true)}
        />
      );
    case "room":
      return (
        <RoomScreen
          service={service}
          code={step.code}
          onNewGame={goToStart}
          onJoinAgain={() => openRoom(step.code, false)}
        />
      );
  }
}

function firstStep(): Step {
  const code = location.hash.slice(1).toUpperCase();
  return /^[A-Z]{4}$/.test(code) ? { screen: "link", code } : { screen: "start" };
}
