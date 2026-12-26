import { type ComponentProps, useId } from "react";

interface Props extends Omit<ComponentProps<"input">, "onChange"> {
  label: string;
  error?: string;
  onChange: (text: string) => void;
}

/** A labelled input whose error is also read out by screen readers. */
export function TextField({ label, error, onChange, ...input }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        {...input}
        id={id}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={error && `${id}-error`}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <p id={`${id}-error`} role="alert" className="error">{error}</p>}
    </div>
  );
}
