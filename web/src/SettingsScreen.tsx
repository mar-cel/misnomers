import {
  defaultSettings,
  MAX_CARDS,
  MAX_TURN_SECONDS,
  MIN_CARDS,
  MIN_TURN_SECONDS,
  type Room,
  type SettingsChange,
  TURN_SECONDS_STEP,
} from "@misnomers/shared";
import { useState } from "react";
import { AdvancedSection } from "./AdvancedSection";
import { BackButton } from "./BackButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
import type { RoomService } from "./roomService";
import { RoundsSection } from "./RoundsSection";
import { PickerRow, steps } from "./SettingRows";
import { useTap } from "./useTap";

interface Props {
  service: RoomService;
  room: Room;
  onClose: () => void;
}

/** Every tap is saved right away, so everyone on this screen sees the same values. */
export function SettingsScreen({ service, room, onClose }: Props) {
  const { cardsPerPlayer, turnSeconds, rounds } = room.settings;
  const suggested = defaultSettings(room.groupSize);
  const [confirming, setConfirming] = useState<number>(); // the new card count
  const { busy, error, send } = useTap();

  const save = (change: SettingsChange) => service.changeSettings(room.code, change);

  function changeCards(count: number) {
    const someoneIsDone = Object.values(room.players).some((player) => player.doneWriting);
    if (count > cardsPerPlayer && someoneIsDone) setConfirming(count);
    else void send(() => save({ cardsPerPlayer: count }));
  }

  return (
    <main>
      <div className="row">
        <BackButton onClick={onClose} />
        <Logo />
        <HelpButton screen="settings" />
      </div>
      <h1>Settings</h1>
      <p>Open to everyone until the game starts.</p>
      {error && <p role="alert" className="error">{error}</p>}

      <section className="settings-box">
        <PickerRow
          title="Cards per person"
          hint={`Suggested for ${room.groupSize} players: ${suggested.cardsPerPlayer}`}
          value={cardsPerPlayer}
          choices={steps(MIN_CARDS, MAX_CARDS)}
          text={(count) => count}
          disabled={busy}
          onChange={changeCards}
        />
        <PickerRow
          title="Turn length"
          hint={`Suggested for ${room.groupSize} players: ${suggested.turnSeconds} sec`}
          value={turnSeconds}
          choices={steps(MIN_TURN_SECONDS, MAX_TURN_SECONDS, TURN_SECONDS_STEP)}
          text={(seconds) => `${seconds} sec`}
          disabled={busy}
          onChange={(seconds) => void send(() => save({ turnSeconds: seconds }))}
        />
      </section>

      <RoundsSection rounds={rounds} disabled={busy} onChange={(next) => void send(() => save({ rounds: next }))} />

      <AdvancedSection
        settings={room.settings}
        hasAi={service.hasAi}
        disabled={busy}
        onChange={(change) => void send(() => save(change))}
      />

      {confirming !== undefined && (
        <ConfirmDialog
          title={`Change to ${confirming} cards each?`}
          text="People who are done may need to write more before the game can start."
          cancelLabel="Cancel"
          confirmLabel={`Use ${confirming}`}
          onConfirm={async () => {
            await save({ cardsPerPlayer: confirming });
            setConfirming(undefined);
          }}
          onClose={() => setConfirming(undefined)}
        />
      )}
    </main>
  );
}
