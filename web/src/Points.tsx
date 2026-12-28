import { useEffect, useRef, useState } from "react";
import { dropCard, flyCard, popNumber, shakeNumber } from "./motion";

/** A score. A small card flies in for a new point, and drops out for one that's taken back. */
export function Points({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  const number = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    const change = value - last.current;
    last.current = value;
    if (change === 0) return;
    const flight = change > 0 ? flyCard(card.current!) : undefined;
    if (!flight) {
      setShown(value);
      if (change < 0) {
        shakeNumber(number.current!);
        dropCard(card.current!);
      }
      return;
    }
    // The number changes when the card lands.
    flight.onfinish = () => {
      setShown(value);
      popNumber(number.current!);
    };
    return () => flight.cancel();
  }, [value]);

  return (
    <b className="points">
      <b ref={number}>{shown}</b>
      <i ref={card} className="point-card" aria-hidden="true" />
    </b>
  );
}
