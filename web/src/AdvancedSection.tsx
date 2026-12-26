import { type GameSettings, MAX_SKIPS, MAX_VETO_SECONDS, MIN_VETO_SECONDS, type SettingsChange, VETO_SECONDS_STEP } from "@misnomers/shared";
import { type ReactNode, useId } from "react";
import { Details } from "./Details";
import { useJustChanged } from "./Setting";

interface Props {
  settings: GameSettings;
  disabled: boolean;
  onChange: (change: SettingsChange) => void;
}

const NO_LIMIT = "none";
const SKIP_CHOICES = Array.from({ length: MAX_SKIPS + 1 }, (_, count) => count);
const VETO_CHOICES = Array.from(
  { length: (MAX_VETO_SECONDS - MIN_VETO_SECONDS) / VETO_SECONDS_STEP + 1 },
  (_, i) => MIN_VETO_SECONDS + i * VETO_SECONDS_STEP,
);

/** Collapsed, so new players never have to see these. */
export function AdvancedSection({ settings, disabled, onChange }: Props) {
  const { skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck } = settings;
  // Also lights up while closed, so nobody misses someone else's change.
  const changed = useJustChanged([skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck].join());
  return (
    <Details title="Advanced" className={changed ? "card advanced changed" : "card advanced"}>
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
        title="Vetoes"
        hint="Cards can be voted out, or skipped ones in."
        checked={vetoes}
        disabled={disabled}
        onChange={(on) => onChange({ vetoes: on })}
      />
      <AdvancedRow title="Veto time" hint="After each turn. Each new vote starts it again.">
        {(id) => (
          <select
            id={id}
            value={vetoSeconds}
            disabled={disabled || !vetoes}
            onChange={({ target }) => onChange({ vetoSeconds: Number(target.value) })}
          >
            {VETO_CHOICES.map((seconds) => <option key={seconds} value={seconds}>{seconds} sec</option>)}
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
    </Details>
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
