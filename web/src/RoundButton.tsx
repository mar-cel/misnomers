import type { ComponentProps, ReactNode } from "react";

interface Props extends Omit<ComponentProps<"button">, "aria-label" | "className"> {
  /** For screen readers, because the button only shows an icon. */
  label: string;
  size?: "small" | "medium" | "big" | "biggest";
  primary?: boolean;
  children: ReactNode;
}

/** The app's only round button, like an IconButton. Pass type="submit" to send a form. */
export function RoundButton({ label, size = "medium", primary = false, type = "button", ...button }: Props) {
  const className = ["round", size !== "medium" && size, primary && "primary"].filter(Boolean).join(" ");
  return <button {...button} type={type} className={className} aria-label={label} />;
}
