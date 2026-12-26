import { type ComponentProps, useId } from "react";

interface Props extends Omit<ComponentProps<"input">, "onChange" | "value"> {
  label: string;
  value: string;
  error?: string;
  /** A taller field for longer text. */
  multiline?: boolean;
  onChange: (text: string) => void;
}

/**
 * The app's only text input, like a TextInputLayout. With a maxLength, typing stops there and the border turns red,
 * and a counter shows once more than half is used. Screen readers read the error and the counter too.
 */
export function TextField({ label, value, error, multiline, onChange, ...input }: Props) {
  const id = useId();
  const { maxLength } = input;
  const isCounted = maxLength !== undefined && value.length > maxLength / 2;
  const isFull = maxLength !== undefined && value.length >= maxLength;
  const Input = (multiline ? "textarea" : "input") as "input"; // They share every prop used here.
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="text-input" data-counted={isCounted} data-full={isFull}>
        <Input
          {...input}
          id={id}
          value={value}
          autoComplete="off"
          aria-invalid={error !== undefined}
          aria-describedby={[error && `${id}-error`, isCounted && `${id}-count`].filter(Boolean).join(" ") || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {isCounted && <span id={`${id}-count`} className="count">{value.length}/{maxLength}</span>}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="error">{error}</p>}
    </div>
  );
}
