import {
  DEFAULT_ADVANCED,
  DEFAULT_GROUP_SIZE,
  defaultSettings,
  MAX_TITLE_LENGTH,
  MIN_PLAYERS,
  MIN_TITLE_LENGTH,
} from "@misnomers/shared";
import { useState } from "react";
import { BackButton } from "./BackButton";
import { Details } from "./Details";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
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
  const [maxTitleLength, setMaxTitleLength] = useState(DEFAULT_ADVANCED.maxTitleLength);
  const { busy, error, send } = useTap();
  const { cardsPerPlayer, turnSeconds } = defaultSettings(groupSize);
  return (
    <main>
      <div className="row">
        <BackButton onClick={onBack} />
        <Logo />
        <HelpButton />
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
      <Details title="Advanced" className="card advanced">
        <section className="setting">
          <h2>Longest card title</h2>
          <Stepper
            label="Longest card title"
            value={maxTitleLength}
            min={MIN_TITLE_LENGTH}
            max={MAX_TITLE_LENGTH}
            step={10}
            unit=" characters"
            disabled={busy}
            onChange={setMaxTitleLength}
          />
          <p>This one can't change after you create the game.</p>
        </section>
      </Details>
      <Details title="How long does a game stay open?">
        <p>It closes after 12 hours without a tap. After that, its code stops working. Its cards are deleted 90 days later.</p>
      </Details>
      <div className="footer">
        {error && <p role="alert" className="error">{error}</p>}
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => send(async () => onCreated(await service.createRoom(groupSize, maxTitleLength)))}
        >
          Create game
        </button>
      </div>
    </main>
  );
}
