import { type CustomRound, MAX_ROUNDS, type Round } from "@misnomers/shared";
import { useState } from "react";
import { AddRoundDialog, CustomRoundDialog } from "./RoundDialogs";
import { Details } from "./Details";
import { CrossIcon, DownArrowIcon, PencilIcon, PlusIcon, UpArrowIcon } from "./Icons";
import { roundText } from "./roundText";
import { useJustChanged } from "./SettingRows";

interface Props {
  rounds: Round[];
  disabled: boolean;
  onChange: (rounds: Round[]) => void;
}

/** Closed, it names the rounds. Open, you can reorder, remove and add them. */
export function RoundsSection({ rounds, disabled, onChange }: Props) {
  const [isAdding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CustomRound>();
  const changed = useJustChanged(JSON.stringify(rounds));

  function moveUp(index: number) {
    const next = [...rounds];
    next.splice(index - 1, 0, ...next.splice(index, 1));
    onChange(next);
  }

  /** Finds the round by its text, because someone else may have moved it in the meantime. */
  function replace(old: CustomRound, next: CustomRound) {
    const isOld = (round: Round) => typeof round !== "string" && round.name === old.name && round.rule === old.rule;
    onChange(rounds.map((round) => (isOld(round) ? next : round)));
  }

  return (
    <Details
      title="Rounds"
      closedText={rounds.map((round) => roundText(round).name).join(", ")}
      className={changed ? "settings-box rounds changed" : "settings-box rounds"}
    >
      <ol>
        {rounds.map((round, i) => {
          const { name, intro } = roundText(round);
          const label = `round ${i + 1}, ${name}`;
          return (
            <li key={i}>
              <span className="round-number">{i + 1}</span>
              <strong>{name}</strong>
              <div>
                {typeof round !== "string" && (
                  <button type="button" className="plain" aria-label={`Edit ${label}`} disabled={disabled} onClick={() => setEditing(round)}>
                    <PencilIcon />
                  </button>
                )}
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
      {editing && <CustomRoundDialog old={editing} onSave={(round) => replace(editing, round)} onClose={() => setEditing(undefined)} />}
    </Details>
  );
}
