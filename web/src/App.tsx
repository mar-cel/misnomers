import { useState } from "react";
import { NameScreen } from "./NameScreen";
import { RoomScreen } from "./RoomScreen";
import type { RoomService } from "./roomService";
import { StartScreen } from "./StartScreen";

type Step =
  | { screen: "start" }
  | { screen: "name"; code: string }
  | { screen: "room"; code: string };

export function App({ service }: { service: RoomService }) {
  const [step, setStep] = useState<Step>({ screen: "start" });

  switch (step.screen) {
    case "start":
      return (
        <StartScreen service={service} onRoomFound={(code) => setStep({ screen: "name", code })} />
      );
    case "name":
      return (
        <NameScreen
          service={service}
          code={step.code}
          onBack={() => setStep({ screen: "start" })}
          onJoined={() => setStep({ screen: "room", code: step.code })}
        />
      );
    case "room":
      return <RoomScreen service={service} code={step.code} />;
  }
}
