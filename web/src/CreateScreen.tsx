import { DEFAULT_GROUP_SIZE, defaultSettings, MIN_PLAYERS } from "@misnomers/shared";
import { useState } from "react";
import { BackButton } from "./BackButton";
import { HelpButton } from "./HelpButton";
import type { RoomService } from "./roomService";
import { Stepper } from "./Stepper";
import { useTap } from "./useTap";

const MAX_GROUP_SIZE = 40; // only for the guess, since any number can join

interface Props {
  service: RoomService;
  onCreated: (code: string) => void;
  onBack: () => void;
}

export function CreateScreen({ service, onCreated, onBack }: Props) {
  const [groupSize, setGroupSize] = useState(DEFAULT_GROUP_SIZE);
  const { busy, error, send } = useTap();
  const { cardsPerPlayer, turnSeconds } = defaultSettings(groupSize);
  return (
    <main>
      <div className="row">
        <BackButton onClick={onBack} />
        <HelpButton screen="create" />
      </div>
      <h1>New game</h1>
      <h2>About how many people are playing?</h2>
      <Stepper
        label="People"
        value={groupSize}
        min={MIN_PLAYERS}
        max={MAX_GROUP_SIZE}
        disabled={busy}
        onChange={setGroupSize}
      />
      <p>A guess is fine.</p>
      <p className="card">
        <strong>{cardsPerPlayer} cards each, {turnSeconds}-second turns.</strong>
        <br />
        You can change this until the game starts.
      </p>
      <details>
        <summary>How long does a game stay open?</summary>
        <p>It closes after 12 hours without a tap. After that, its code stops working.</p>
      </details>
      <div className="footer">
        {error && <p role="alert" className="error">{error}</p>}
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => send(async () => onCreated(await service.createRoom(groupSize)))}
        >
          Create game
        </button>
      </div>
    </main>
  );
}
