import type { Card } from "@misnomers/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { moveTopCard, type TopCardMove, raiseNextCard } from "./motion";

export type DeckCard = Card & { id: string };

/** What the clue giver tapped. An Undo plays the tap it takes back in reverse. */
export interface DeckMove {
  tap: TopCardMove;
  undo?: boolean;
}

interface Props {
  card: DeckCard | null;
  move?: DeckMove;
  hasMore: boolean;
}

/** The card being played, on top of a pile. A new card animates the last tap. */
export function CardDeck({ card, move, hasMore }: Props) {
  const last = useRef(card);
  const current = useRef<HTMLElement>(null);
  const old = useRef<HTMLElement>(null);
  const [leaving, setLeaving] = useState<{ card: DeckCard; move: DeckMove }>();

  useLayoutEffect(() => {
    const before = last.current;
    last.current = card;
    if (before?.id === card?.id) return;
    setLeaving(before && card && move ? { card: before, move } : undefined);
  }, [card]);

  useLayoutEffect(() => {
    if (!leaving) return;
    const { tap, undo = false } = leaving.move;
    // In reverse, the new card is the one that comes back on top.
    const top = undo ? current.current! : old.current!;
    const next = undo ? old.current! : current.current!;
    const moving = [moveTopCard(top, tap, undo), raiseNextCard(next, undo)];
    if (moving[0]) moving[0].onfinish = () => setLeaving(undefined);
    else setLeaving(undefined);
    return () => moving.forEach((animation) => animation?.cancel());
  }, [leaving]);

  return (
    <div className="card-deck">
      {hasMore && <div className="pile" />}
      <CardFace ref={current} card={card} />
      {leaving && <CardFace key={leaving.card.id} ref={old} card={leaving.card} isLeaving />}
    </div>
  );
}

function CardFace({ ref, card, isLeaving }: { ref: React.Ref<HTMLElement>; card: DeckCard | null; isLeaving?: boolean }) {
  return (
    <section ref={ref} className="current-card" aria-hidden={isLeaving}>
      <h1>{card?.title}</h1>
      {card?.description && <p>{card.description}</p>}
    </section>
  );
}
