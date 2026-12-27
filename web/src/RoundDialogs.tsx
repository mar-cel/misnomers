import {
  cleanRound, type CustomRound, MAX_ROUND_NAME_LENGTH, MAX_ROUND_RULE_LENGTH, type Round, ROUND_TYPES,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { roundText } from "./roundText";
import { TextField } from "./TextField";

/** A list of rounds to pick from. Custom goes on to a second pop-up. */
export function AddRoundDialog({ onAdd, onClose }: { onAdd: (round: Round) => void; onClose: () => void }) {
  const [isCustom, setCustom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  if (isCustom) return <CustomRoundDialog onSave={onAdd} onClose={onClose} />;
  return (
    <dialog ref={dialog} className="add-round" aria-label="Add a round" onClose={onClose}>
      <h1>Add a round</h1>
      <ul>
        <li>
          <button type="button" onClick={() => setCustom(true)}>
            <strong>Custom</strong>
            <small>Your own name and clue rule.</small>
          </button>
        </li>
        {ROUND_TYPES.map((round) => (
          <li key={round}>
            <button
              type="button"
              onClick={() => {
                onAdd(round);
                onClose();
              }}
            >
              <strong>{roundText(round).name}</strong>
              <small>{roundText(round).intro}</small>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClose}>Cancel</button>
    </dialog>
  );
}

interface CustomRoundProps {
  /** The one to edit, if it's not a new one. */
  old?: CustomRound;
  onSave: (round: CustomRound) => void;
  onClose: () => void;
}

export function CustomRoundDialog({ old, onSave, onClose }: CustomRoundProps) {
  const [name, setName] = useState(old?.name ?? "");
  const [rule, setRule] = useState(old?.rule ?? "");
  const [isChecked, setChecked] = useState(false); // so errors wait for the first try
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  function save(event: FormEvent) {
    event.preventDefault();
    const round = cleanRound({ name, rule });
    if (!round.name || !round.rule) return setChecked(true);
    onSave(round);
    onClose();
  }

  return (
    <dialog ref={dialog} aria-label="Custom round" onClose={onClose}>
      <h1>Custom round</h1>
      <form onSubmit={save}>
        <TextField
          label="Name"
          maxLength={MAX_ROUND_NAME_LENGTH}
          value={name}
          error={isChecked && !name.trim() ? "Type a name first." : undefined}
          onChange={setName}
          autoFocus
        />
        <TextField
          multiline
          label="Clue rule"
          maxLength={MAX_ROUND_RULE_LENGTH}
          value={rule}
          error={isChecked && !rule.trim() ? "Type a rule first." : undefined}
          onChange={setRule}
        />
        <p className="hint">Everyone sees this rule before and during the round.</p>
        <div className="buttons">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary">{old ? "Save" : "Add round"}</button>
        </div>
      </form>
    </dialog>
  );
}
