import { type GameSettings, MAX_SKIPS, MAX_VETO_SECONDS, MIN_VETO_SECONDS, type SettingsChange, VETO_SECONDS_STEP } from "@misnomers/shared";
import { type ReactNode, useId } from "react";
import { Details } from "./Details";
import { useJustChanged } from "./Setting";

interface Props {
  settings: GameSettings;
  /** False while AI is off for the whole app. */
  hasAi: boolean;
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
export function AdvancedSection({ settings, hasAi, disabled, onChange }: Props) {
  const { skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck, aiHelp } = settings;
  // Also lights up while closed, so nobody misses someone else's change.
  const changed = useJustChanged([skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck, aiHelp].join());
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
      <AdvancedRow title="Veto time" hint="Starts again with each new vote.">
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
      <SwitchRow
        title="AI help"
        hint="Writes missing descriptions and spots cards that mean the same."
        problem={hasAi ? undefined : "AI is turned off for all games right now."}
        checked={hasAi && aiHelp}
        disabled={disabled || !hasAi}
        onChange={(on) => onChange({ aiHelp: on })}
      />
    </Details>
  );
}

interface RowProps {
  title: string;
  hint: string;
  /** Why it can't be changed. */
  problem?: string;
  /** Gets the id that ties the control to its label. */
  children: (id: string) => ReactNode;
}

export function AdvancedRow({ title, hint, problem, children }: RowProps) {
  const id = useId();
  return (
    <div className="advanced-row">
      <div>
        <label htmlFor={id}>{title}</label>
        <p>{hint}</p>
        {problem && <p className="error">{problem}</p>}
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

export function SwitchRow({ title, hint, problem, checked, disabled, onChange }: SwitchRowProps) {
  return (
    <AdvancedRow title={title} hint={hint} problem={problem}>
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
