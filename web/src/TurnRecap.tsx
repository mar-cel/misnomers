import { canCorrect, type GameRoom, type RecapCard, teamName } from "@misnomers/shared";
import { type ReactNode, useEffect, useState } from "react";
import type { GameService } from "./gameService";
import { useTap } from "./useTap";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** The last turn's cards. Its clue giver can correct them until the next turn starts. */
export function TurnRecap({ service, room }: Props) {
  const { busy, error, send } = useTap();
  const { lastTurn } = room;
  if (!lastTurn) return null;

  const giver = room.players[lastTurn.clueGiver]!;
  const cards = lastTurn.cards ?? [];
  const isMine = canCorrect(room, service.playerId);
  const button = (card: RecapCard, scored: boolean, label: string) => (
    <button
      type="button"
      disabled={busy}
      aria-label={`${label}: ${card.title}`}
      onClick={() => void send(() => service.setScored(card.id, scored))}
    >
      {label}
    </button>
  );
  return (
    <section className="recap">
      <p className="last-turn">{giver.name} got {lastTurn.points} for {teamName(room, giver.team)}</p>
      {cards.length > 0 && (
        <ul>
          {cards.map((card) => (
            <li key={card.id} className={card.scored ? undefined : "not-scored"}>
              <span>{card.scored ? card.title : <><s>{card.title}</s> Not scored</>}</span>
              {isMine && (card.scored ? button(card, false, "Take back") : button(card, true, "Count it"))}
            </li>
          ))}
        </ul>
      )}
      {isMine && (
        <MissedCards service={service} shown={cards}>
          {(card) => button(card, true, "Got it")}
        </MissedCards>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}

interface MissedProps {
  service: GameService;
  shown: RecapCard[];
  children: (card: RecapCard) => ReactNode;
}

/** For the clue giver only, because these cards are still in the deck. */
function MissedCards({ service, shown, children }: MissedProps) {
  const [missed, setMissed] = useState<RecapCard[]>([]);
  useEffect(() => service.watchMissedCards(setMissed), [service]);

  // Once counted, a card is in everyone's list.
  const cards = missed.filter(({ id }) => !shown.some((card) => card.id === id));
  if (cards.length === 0) return null;
  return (
    <>
      <p>Not guessed. Only you can see these.</p>
      <ul>
        {cards.map((card) => <li key={card.id}><span>{card.title}</span>{children(card)}</li>)}
      </ul>
    </>
  );
}
