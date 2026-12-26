import { canCancelVeto, canCountCards, type GameRoom, isVoting, type PlayedCard, type RecapCard, teamName, vetoTimerStart, type Vote } from "@misnomers/shared";
import { type ReactNode, useEffect, useState } from "react";
import type { GameService } from "./gameService";
import { CheckIcon, CrossIcon, ThumbDownIcon, ThumbUpIcon } from "./Icons";
import { useSecondsLeft } from "./useSecondsLeft";
import { useTap } from "./useTap";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** The last turn's cards. Until the next turn starts, anyone can veto them and the clue giver can count ones they missed. */
export function TurnRecap(props: Props) {
  const { lastTurn } = props.room;
  return lastTurn ? <Recap {...props} lastTurn={lastTurn} /> : null;
}

function Recap({ service, room, lastTurn }: Props & { lastTurn: NonNullable<GameRoom["lastTurn"]> }) {
  const { busy, error, send } = useTap();
  const { vetoes } = room;
  const voting = isVoting(room);
  const secondsLeft = useSecondsLeft(service, vetoTimerStart(room), room.settings.vetoSeconds, voting ? "endVote" : null);

  const canVeto = room.settings.vetoes && secondsLeft > 0;
  const giver = room.players[lastTurn.clueGiver]!;
  const cards = lastTurn.cards ?? [];
  const isMine = canCountCards(room, service.playerId);

  /** Tapping your own veto again cancels it, until someone else votes. */
  function vote(card: RecapCard, choice: Vote) {
    const isCancel = choice === "veto" && canCancelVeto(room, service.playerId, card.id);
    void send(() => (isCancel ? service.cancelVeto(card.id) : service.castVote(card.id, choice)));
  }
  const voteButton = (card: RecapCard, choice: Vote) => (
    <button
      type="button"
      className="circle vote"
      disabled={busy || secondsLeft === 0}
      aria-label={`${choice === "keep" ? "Keep" : "Veto"}: ${card.title}`}
      aria-pressed={vetoes![card.id]!.votes[service.playerId] === choice}
      onClick={() => vote(card, choice)}
    >
      {choice === "keep" ? <ThumbUpIcon /> : <ThumbDownIcon />}
    </button>
  );

  function actions(card: PlayedCard): ReactNode {
    if (voting && vetoes![card.id]) return <>{voteButton(card, "keep")}{voteButton(card, "veto")}</>;
    if (card.vote === "veto") return <span role="img" aria-label="Vetoed" className="circle"><CrossIcon /></span>;
    if (card.vote) return <span role="img" aria-label="Kept by vote" className="circle"><CheckIcon /></span>;
    if (!canVeto) return null;
    return (
      <button
        type="button"
        className="circle"
        disabled={busy}
        aria-label={`Veto: ${card.title}`}
        onClick={() => void send(() => service.vetoCard(card.id))}
      >
        <ThumbDownIcon />
      </button>
    );
  }

  // Without a card to veto, there's nothing to wait for.
  const showsTimer = voting || (canVeto && cards.some((card) => card.scored && !card.vote));
  return (
    <section className="recap">
      <div className="recap-top">
        <p className="last-turn">{giver.name} got {lastTurn.points} for {teamName(room, giver.team)}</p>
        {showsTimer && <span>{voting ? "Vote" : "Veto"} <strong role="timer">0:{String(secondsLeft).padStart(2, "0")}</strong></span>}
      </div>
      {cards.length > 0 && (
        <ul>
          {cards.map((card) => (
            <li key={card.id} className={card.scored ? undefined : "not-scored"}>
              <span>{card.scored ? card.title : <s>{card.title}</s>}</span>
              {actions(card)}
            </li>
          ))}
        </ul>
      )}
      {isMine && !voting && (
        <MissedCards service={service} shown={cards}>
          {(card) => (
            <button
              type="button"
              disabled={busy}
              aria-label={`Got it: ${card.title}`}
              onClick={() => void send(() => service.countCard(card.id))}
            >
              Got it
            </button>
          )}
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
