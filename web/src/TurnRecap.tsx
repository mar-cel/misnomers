import { canCancelVeto, type GameRoom, isVoting, type PlayedCard, type RecapCard, teamName, vetoTimerStart, type Vote } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { TeamIcon } from "./GameParts";
import type { GameService } from "./gameService";
import { CheckIcon, CrossIcon, SkipIcon, ThumbDownIcon, ThumbUpIcon } from "./Icons";
import { useSecondsLeft } from "./useSecondsLeft";
import { useTap } from "./useTap";

interface Props {
  service: GameService;
  room: GameRoom;
}

/** The last turn's cards. Until the next turn starts, anyone can ask for a vote on a scored card, and the clue giver on a skipped one. */
export function TurnRecap(props: Props) {
  const { lastTurn } = props.room;
  return lastTurn ? <Recap {...props} lastTurn={lastTurn} /> : null;
}

function Recap({ service, room, lastTurn }: Props & { lastTurn: NonNullable<GameRoom["lastTurn"]> }) {
  const { busy, error, send } = useTap();
  const { vetoes } = room;
  const voting = isVoting(room);
  const secondsLeft = useSecondsLeft(service, vetoTimerStart(room), room.settings.vetoSeconds, voting ? "endVote" : null);
  const missed = useMissedCards(service, lastTurn.clueGiver === service.playerId);

  const canAsk = room.settings.vetoes && secondsLeft > 0;
  const giver = room.players[lastTurn.clueGiver]!;
  const cards = lastTurn.cards ?? [];
  const scored = cards.filter((card) => !card.skipped);
  const shown = cards.filter((card) => card.skipped);
  const hidden = missed.filter(({ id }) => !cards.some((card) => card.id === id));
  // In the clue giver's order, so a card stays in place when its vote starts.
  const place = ({ id }: RecapCard) => missed.findIndex((card) => card.id === id);
  const skipped: PlayedCard[] = [...shown, ...hidden.map((card) => ({ ...card, scored: false }))]
    .sort((a, b) => place(a) - place(b));

  /** Tapping the thumb that asked for the vote again cancels it, until someone else votes. */
  function vote(card: PlayedCard, choice: Vote) {
    const isCancel = choice === (card.skipped ? "keep" : "veto") && canCancelVeto(room, service.playerId, card.id);
    void send(() => (isCancel ? service.cancelVeto(card.id) : service.castVote(card.id, choice)));
  }
  const voteButton = (card: PlayedCard, choice: Vote) => (
    <button
      type="button"
      className="circle vote"
      disabled={busy || secondsLeft === 0}
      aria-label={`${LABELS[choice]}: ${card.title}`}
      aria-pressed={vetoes![card.id]!.votes[service.playerId] === choice}
      onClick={() => vote(card, choice)}
    >
      {choice === "keep" ? <ThumbUpIcon /> : <ThumbDownIcon />}
    </button>
  );
  /** The gray thumb that asks for a vote. */
  const askButton = ({ id, title }: PlayedCard, choice: Vote) => (
    <button
      type="button"
      className="circle"
      disabled={busy}
      aria-label={`${LABELS[choice]}: ${title}`}
      onClick={() => void send(() => (choice === "keep" ? service.claimCard(id) : service.vetoCard(id)))}
    >
      {choice === "keep" ? <ThumbUpIcon /> : <ThumbDownIcon />}
    </button>
  );
  const actions = (card: PlayedCard, ask: Vote) => {
    if (voting && vetoes![card.id]) return <>{voteButton(card, "keep")}{voteButton(card, "veto")}</>;
    if (card.vote === "keep") return <span role="img" aria-label="Voted in" className="circle"><CheckIcon /></span>;
    if (card.vote) return <span role="img" aria-label="Voted out" className="circle"><CrossIcon /></span>;
    return canAsk && askButton(card, ask);
  };
  const list = (title: string, items: PlayedCard[], ask: Vote) => (
    <ul aria-label={title}>
      {items.map((card) => (
        <li key={card.id} className={card.vote === "veto" ? "voted-out" : undefined}>
          {title === "Scored" ? <CheckIcon /> : <SkipIcon />}
          <span>{card.vote === "veto" && !card.skipped ? <s>{card.title}</s> : card.title}</span>
          {actions(card, ask)}
        </li>
      ))}
    </ul>
  );

  // Without a card to vote on, there's nothing to wait for.
  const showsTimer = voting || (canAsk && (hidden.length > 0 || scored.some((card) => !card.vote)));
  return (
    <>
      <h2 className="section-title">Last turn</h2>
      <section className="recap">
        <h2>
          <TeamIcon room={room} team={giver.team} label={teamName(room, giver.team)} />
          <span>{lastTurn.clueGiver === service.playerId ? "You" : giver.name} <strong>+{lastTurn.points}</strong></span>
          {showsTimer && <small>Vote <strong role="timer">0:{String(secondsLeft).padStart(2, "0")}</strong></small>}
        </h2>
        {scored.length > 0 && list("Scored", scored, "veto")}
        {skipped.length > 0 && list("Skipped", skipped, "keep")}
        {error && <p role="alert" className="error">{error}</p>}
      </section>
    </>
  );
}

const LABELS: Record<Vote, string> = { keep: "Thumbs up", veto: "Thumbs down" };

/** For the clue giver only, because these cards are still in the deck. */
function useMissedCards(service: GameService, isClueGiver: boolean): RecapCard[] {
  const [missed, setMissed] = useState<RecapCard[]>([]);
  useEffect(() => {
    if (!isClueGiver) return;
    const stop = service.watchMissedCards(setMissed);
    return () => {
      stop();
      setMissed([]);
    };
  }, [service, isClueGiver]);
  return missed;
}
