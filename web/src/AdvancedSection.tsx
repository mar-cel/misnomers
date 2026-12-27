import { type GameSettings, MAX_SKIPS, MAX_VETO_SECONDS, MIN_VETO_SECONDS, type SettingsChange, VETO_SECONDS_STEP } from "@misnomers/shared";
import { Details } from "./Details";
import { PickerRow, steps, SwitchRow, useJustChanged } from "./SettingRows";

interface Props {
  settings: GameSettings;
  /** False while AI is off for the whole app. */
  hasAi: boolean;
  disabled: boolean;
  onChange: (change: SettingsChange) => void;
}

/** Collapsed, so new players never have to see these. The most important ones come first. */
export function AdvancedSection({ settings, hasAi, disabled, onChange }: Props) {
  const { skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck, aiHelp } = settings;
  // Only shows while it's closed, so nobody misses someone else's change.
  const changed = useJustChanged([skipsPerTurn, vetoes, vetoSeconds, tapAlerts, roundCards, duplicateCheck, aiHelp].join());
  return (
    <Details title="Advanced" className={changed ? "settings-box changed" : "settings-box"}>
      <div className="setting-group" data-off={!vetoes}>
        <SwitchRow
          title="Vetoes"
          hint="Cards can be voted out, or skipped ones in."
          checked={vetoes}
          disabled={disabled}
          onChange={(on) => onChange({ vetoes: on })}
        />
        {vetoes && (
          <PickerRow
            title="Time to vote"
            hint="Starts again with each new vote."
            value={vetoSeconds}
            choices={steps(MIN_VETO_SECONDS, MAX_VETO_SECONDS, VETO_SECONDS_STEP)}
            text={(seconds) => `${seconds} sec`}
            disabled={disabled}
            onChange={(seconds) => onChange({ vetoSeconds: seconds })}
          />
        )}
      </div>
      <PickerRow
        title="Skips per turn"
        hint="How often a clue giver can skip."
        value={skipsPerTurn}
        choices={[null, ...steps(0, MAX_SKIPS)]}
        text={(count) => (count === null ? "No limit" : count || "No skips")}
        disabled={disabled}
        onChange={(count) => onChange({ skipsPerTurn: count })}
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
        problem={hasAi ? undefined : "AI is currently off for all games."}
        checked={hasAi && aiHelp}
        disabled={disabled || !hasAi}
        onChange={(on) => onChange({ aiHelp: on })}
      />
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
    </Details>
  );
}
