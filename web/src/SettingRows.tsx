import { type ReactNode, useEffect, useId, useRef, useState } from "react";

const HIGHLIGHT_MS = 5000;

/** True for a few seconds after anyone changes the value. */
export function useJustChanged(value: string | number | boolean | null): boolean {
  const [changed, setChanged] = useState(false);
  const lastValue = useRef(value);

  useEffect(() => {
    if (lastValue.current === value) return;
    lastValue.current = value;
    setChanged(true);
    const timer = setTimeout(() => setChanged(false), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return changed;
}

interface RowProps {
  title: string;
  hint: string;
  /** Why it can't be changed. */
  problem?: string;
  disabled: boolean;
}

/** One setting: its name and hint, and the control on the right. Lights up after a change. */
function Row({ title, hint, problem, value, children }: Omit<RowProps, "disabled"> & {
  value: string | number | boolean | null;
  /** Gets the id that ties the control to its label. */
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const changed = useJustChanged(value);
  return (
    <div className={changed ? "setting-row changed" : "setting-row"}>
      <div>
        <label htmlFor={id}>{title}</label>
        <p>{hint}</p>
        {problem && <p className="error">{problem}</p>}
      </div>
      {children(id)}
    </div>
  );
}

interface SwitchRowProps extends RowProps {
  checked: boolean;
  onChange: (on: boolean) => void;
}

export function SwitchRow({ checked, disabled, onChange, ...row }: SwitchRowProps) {
  return (
    <Row {...row} value={checked}>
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
    </Row>
  );
}

const NO_LIMIT = "none";

interface PickerRowProps<T extends number | null> extends RowProps {
  value: T;
  choices: T[];
  text: (choice: T) => string | number;
  onChange: (choice: T) => void;
}

/** Opens the phone's own list to pick from. */
export function PickerRow<T extends number | null>({ value, choices, text, disabled, onChange, ...row }: PickerRowProps<T>) {
  const key = (choice: T) => String(choice ?? NO_LIMIT);
  return (
    <Row {...row} value={value}>
      {(id) => (
        <select
          id={id}
          value={key(value)}
          disabled={disabled}
          onChange={({ target }) => onChange(choices[target.selectedIndex]!)}
        >
          {choices.map((choice) => <option key={key(choice)} value={key(choice)}>{text(choice)}</option>)}
        </select>
      )}
    </Row>
  );
}

/** All the choices from min to max. */
export function steps(min: number, max: number, step = 1): number[] {
  return Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);
}
