import { type ComponentProps, type KeyboardEvent, useId } from "react";

interface Props extends Omit<ComponentProps<"textarea">, "onChange" | "value"> {
  label: string;
  value: string;
  error?: string;
  /** For longer text: starts taller, and Enter starts a new line instead of submitting. */
  multiline?: boolean;
  onChange: (text: string) => void;
}

/**
 * The app's only text input, like a TextInputLayout. It grows until all its text shows. With a maxLength, typing stops
 * there and the border turns red, and a counter shows once more than half is used. Screen readers read the error and
 * the counter too.
 */
export function TextField({ label, value, error, multiline = false, onChange, ...input }: Props) {
  const id = useId();
  const { maxLength, placeholder } = input;
  const isCounted = maxLength !== undefined && value.length > maxLength / 2;
  const isFull = maxLength !== undefined && value.length >= maxLength;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {/* An invisible copy of the text sets the height, because older iPhones can't size an input to its text. */}
      <div
        className="text-input"
        data-text={value || placeholder}
        data-multiline={multiline}
        data-counted={isCounted}
        data-full={isFull}
      >
        {/* Always a textarea, because an <input> can't wrap. */}
        <textarea
          rows={1}
          enterKeyHint={multiline ? undefined : "done"}
          {...input}
          id={id}
          value={value}
          autoComplete="off"
          aria-invalid={error !== undefined}
          aria-describedby={[error && `${id}-error`, isCounted && `${id}-count`].filter(Boolean).join(" ") || undefined}
          onKeyDown={multiline ? undefined : submitOnEnter}
          onChange={({ target }) => onChange(multiline ? target.value : target.value.replace(/\s*\n\s*/g, " "))}
        />
        {isCounted && <span id={`${id}-count`} className="count">{value.length}/{maxLength}</span>}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="error">{error}</p>}
    </div>
  );
}

/** What an <input> does by itself: Enter taps the form's button, unless it's off. */
function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  event.preventDefault();
  event.currentTarget.form?.querySelector<HTMLButtonElement>("button:not([type=button])")?.click();
}
