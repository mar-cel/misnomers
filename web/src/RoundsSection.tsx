import { MAX_ROUNDS, ROUND_TYPES, type RoundType } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";
import { Details } from "./Details";
import { CrossIcon, DownArrowIcon, PlusIcon, UpArrowIcon } from "./Icons";
import { ROUND_TEXT } from "./roundText";
import { useJustChanged } from "./SettingRows";

interface Props {
  rounds: RoundType[];
  disabled: boolean;
  onChange: (rounds: RoundType[]) => void;
}

/** Closed, it names the rounds. Open, you can reorder, remove and add them. */
export function RoundsSection({ rounds, disabled, onChange }: Props) {
  const [isAdding, setAdding] = useState(false);
  const changed = useJustChanged(rounds.join());

  function moveUp(index: number) {
    const next = [...rounds];
    next.splice(index - 1, 0, ...next.splice(index, 1));
    onChange(next);
  }

  return (
    <Details
      title="Rounds"
      closedText={rounds.map((round) => ROUND_TEXT[round].name).join(", ")}
      className={changed ? "settings-box rounds changed" : "settings-box rounds"}
    >
      <ol>
        {rounds.map((round, i) => {
          const { name, intro } = ROUND_TEXT[round];
          const label = `round ${i + 1}, ${name}`;
          return (
            <li key={i}>
              <span className="round-number">{i + 1}</span>
              <strong>{name}</strong>
              <div>
                <button type="button" className="plain" aria-label={`Move up ${label}`} disabled={disabled || i === 0} onClick={() => moveUp(i)}>
                  <UpArrowIcon />
                </button>
                <button
                  type="button"
                  className="plain"
                  aria-label={`Move down ${label}`}
                  disabled={disabled || i === rounds.length - 1}
                  onClick={() => moveUp(i + 1)}
                >
                  <DownArrowIcon />
                </button>
                <button
                  type="button"
                  className="plain"
                  aria-label={`Remove ${label}`}
                  disabled={disabled || rounds.length === 1}
                  onClick={() => onChange(rounds.filter((_, other) => other !== i))}
                >
                  <CrossIcon />
                </button>
              </div>
              <p>{intro}</p>
            </li>
          );
        })}
      </ol>
      {rounds.length < MAX_ROUNDS && (
        <button type="button" className="round" aria-label="Add a round" disabled={disabled} onClick={() => setAdding(true)}>
          <PlusIcon />
        </button>
      )}
      {isAdding && <AddRoundDialog onAdd={(round) => onChange([...rounds, round])} onClose={() => setAdding(false)} />}
    </Details>
  );
}

function AddRoundDialog({ onAdd, onClose }: { onAdd: (round: RoundType) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} className="add-round" aria-label="Add a round" onClose={onClose}>
      <h1>Add a round</h1>
      <ul>
        {ROUND_TYPES.map((round) => (
          <li key={round}>
            <button
              type="button"
              onClick={() => {
                onAdd(round);
                onClose();
              }}
            >
              <strong>{ROUND_TEXT[round].name}</strong>
              <small>{ROUND_TEXT[round].intro}</small>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClose}>Cancel</button>
    </dialog>
  );
}
