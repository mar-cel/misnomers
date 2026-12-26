import {
  defaultSettings,
  type GameSettings,
  MAX_CARDS,
  MAX_ROUNDS,
  MAX_TURN_SECONDS,
  MIN_CARDS,
  MIN_TURN_SECONDS,
  ROUND_TYPES,
  type Room,
  type RoundType,
} from "@misnomers/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BackButton } from "./BackButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { HelpButton } from "./HelpButton";
import type { RoomService } from "./roomService";
import { ROUND_TEXT } from "./roundText";
import { Stepper } from "./Stepper";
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

  const save = (change: Partial<GameSettings>) => service.changeSettings(room.code, change);
  const saveRounds = (next: RoundType[]) => void send(() => save({ rounds: next }));

  function changeCards(count: number) {
    const someoneIsDone = Object.values(room.players).some((player) => player.doneWriting);
    if (count > cardsPerPlayer && someoneIsDone) setConfirming(count);
    else void send(() => save({ cardsPerPlayer: count }));
  }

  return (
    <main>
      <div className="row">
        <BackButton onClick={onClose} />
        <HelpButton screen="settings" />
      </div>
      <h1>Settings</h1>
      <p>Open to everyone until the game starts.</p>

      <Setting title="Cards per person" value={cardsPerPlayer}>
        <Stepper
          label="Cards per person"
          value={cardsPerPlayer}
          min={MIN_CARDS}
          max={MAX_CARDS}
          disabled={busy}
          onChange={changeCards}
        />
        <p>Suggested for {room.groupSize} players: {suggested.cardsPerPlayer}</p>
      </Setting>

      <Setting title="Turn length" value={turnSeconds}>
        <Stepper
          label="Turn length"
          value={turnSeconds}
          min={MIN_TURN_SECONDS}
          max={MAX_TURN_SECONDS}
          step={15}
          unit=" sec"
          disabled={busy}
          onChange={(seconds) => void send(() => save({ turnSeconds: seconds }))}
        />
        <p>Suggested for {room.groupSize} players: {suggested.turnSeconds} sec</p>
      </Setting>

      <Setting title="Rounds" value={rounds.join()}>
        <RoundList rounds={rounds} disabled={busy} onChange={saveRounds} />
      </Setting>

      <div className="footer">
        {error && <p role="alert" className="error">{error}</p>}
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>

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

const HIGHLIGHT_MS = 5000;

/** One setting. It lights up for a few seconds after anyone changes it. */
function Setting({ title, value, children }: { title: string; value: string | number; children: ReactNode }) {
  const [changed, setChanged] = useState(false);
  const lastValue = useRef(value);

  useEffect(() => {
    if (lastValue.current === value) return;
    lastValue.current = value;
    setChanged(true);
    const timer = setTimeout(() => setChanged(false), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <section className={changed ? "card setting changed" : "card setting"}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

interface RoundListProps {
  rounds: RoundType[];
  disabled: boolean;
  onChange: (rounds: RoundType[]) => void;
}

function RoundList({ rounds, disabled, onChange }: RoundListProps) {
  function moveUp(index: number) {
    const next = [...rounds];
    next.splice(index - 1, 0, ...next.splice(index, 1));
    onChange(next);
  }

  return (
    <>
      <ol>
        {rounds.map((round, i) => {
          const name = `round ${i + 1}, ${ROUND_TEXT[round].name}`;
          return (
            <li key={i}>
              <span>{i + 1}. {ROUND_TEXT[round].name}</span>
              <button
                type="button"
                className="small"
                aria-label={`Move up ${name}`}
                disabled={disabled || i === 0}
                onClick={() => moveUp(i)}
              >
                ↑
              </button>
              <button
                type="button"
                className="small"
                aria-label={`Move down ${name}`}
                disabled={disabled || i === rounds.length - 1}
                onClick={() => moveUp(i + 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="small"
                aria-label={`Remove ${name}`}
                disabled={disabled || rounds.length === 1}
                onClick={() => onChange(rounds.filter((_, other) => other !== i))}
              >
                ×
              </button>
            </li>
          );
        })}
      </ol>
      {rounds.length < MAX_ROUNDS && (
        <select
          aria-label="Add a round"
          value=""
          disabled={disabled}
          onChange={(event) => onChange([...rounds, event.target.value as RoundType])}
        >
          <option value="" disabled>+ Add a round</option>
          {ROUND_TYPES.map((round) => <option key={round} value={round}>{ROUND_TEXT[round].name}</option>)}
        </select>
      )}
    </>
  );
}
