import { type ReactNode, useEffect, useRef, useState } from "react";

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

/** One setting. It lights up after a change. */
export function Setting({ title, value, children }: { title: string; value: string | number; children: ReactNode }) {
  const changed = useJustChanged(value);
  return (
    <section className={changed ? "card setting changed" : "card setting"}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
