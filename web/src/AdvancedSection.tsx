import { type GameSettings, MAX_SKIPS, type SettingsChange } from "@misnomers/shared";
import { type ReactNode, useId } from "react";
import { useJustChanged } from "./Setting";

interface Props {
  settings: GameSettings;
  disabled: boolean;
  onChange: (change: SettingsChange) => void;
}

const NO_LIMIT = "none";
const SKIP_CHOICES = Array.from({ length: MAX_SKIPS + 1 }, (_, count) => count);

/** Collapsed, so new players never have to see these. */
export function AdvancedSection({ settings, disabled, onChange }: Props) {
  const { skipsPerTurn, tapAlerts, roundCards, duplicateCheck } = settings;
  // Also lights up while closed, so nobody misses someone else's change.
  const changed = useJustChanged([skipsPerTurn, tapAlerts, roundCards, duplicateCheck].join());
  return (
    <details className={changed ? "card advanced changed" : "card advanced"}>
      <summary>Advanced</summary>
      <AdvancedRow title="Skips per turn" hint="How often a clue giver can skip.">
        {(id) => (
          <select
            id={id}
            value={skipsPerTurn ?? NO_LIMIT}
            disabled={disabled}
            onChange={({ target }) =>
              onChange({ skipsPerTurn: target.value === NO_LIMIT ? null : Number(target.value) })
            }
          >
            <option value={NO_LIMIT}>No limit</option>
            {SKIP_CHOICES.map((count) => <option key={count} value={count}>{count === 0 ? "No skips" : count}</option>)}
          </select>
        )}
      </AdvancedRow>
      <SwitchRow
        title="Tap alerts"
        hint="Everyone sees each Got it and Skip."
        checked={tapAlerts}
        disabled={disabled}
        onChange={(on) => onChange({ tapAlerts: on })}
      />
      <SwitchRow
        title="Cards after each round"
        hint="Lists what each team guessed."
        checked={roundCards}
        disabled={disabled}
        onChange={(on) => onChange({ roundCards: on })}
      />
      <SwitchRow
        title="Duplicate check"
        hint="Two people can't write the same card."
        checked={duplicateCheck}
        disabled={disabled}
        onChange={(on) => onChange({ duplicateCheck: on })}
      />
    </details>
  );
}

interface RowProps {
  title: string;
  hint: string;
  /** Gets the id that ties the control to its label. */
  children: (id: string) => ReactNode;
}

export function AdvancedRow({ title, hint, children }: RowProps) {
  const id = useId();
  return (
    <div className="advanced-row">
      <div>
        <label htmlFor={id}>{title}</label>
        <p>{hint}</p>
      </div>
      {children(id)}
    </div>
  );
}

interface SwitchRowProps extends Omit<RowProps, "children"> {
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
}

export function SwitchRow({ title, hint, checked, disabled, onChange }: SwitchRowProps) {
  return (
    <AdvancedRow title={title} hint={hint}>
      {(id) => (
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={({ target }) => onChange(target.checked)}
        />
      )}
    </AdvancedRow>
  );
}
