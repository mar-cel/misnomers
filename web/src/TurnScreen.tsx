import { canUndo, type Card, type GameRoom, skipsLeft } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { Clock } from "./Clock";
import { cardsLeft, ClueRule, Guessers, MyTeam, ScoreBoard, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { CheckIcon, SkipIcon, UndoIcon } from "./Icons";
import { TapToast } from "./TapToast";
import { useSecondsLeft } from "./useSecondsLeft";
import { useTap } from "./useTap";

const LOCK_MS = 1000;
const TOAST_MS = 2500;

interface Props {
  service: GameService;
  room: GameRoom;
}

export function TurnScreen({ service, room }: Props) {
  const secondsLeft = useSecondsLeft(service, room.turn.startedAt, room.settings.turnSeconds, "endTurn");
  return room.turn.clueGiver === service.playerId
    ? <ClueGiverView service={service} room={room} secondsLeft={secondsLeft} />
    : <EveryoneElseView service={service} room={room} secondsLeft={secondsLeft} />;
}

function ClueGiverView({ service, room, secondsLeft }: Props & { secondsLeft: number }) {
  const [card, setCard] = useState<Card | null>(null);
  const [locked, setLocked] = useState(false);
  const [lastCardTaps, setLastCardTaps] = useState(0); // above 0 while the toast shows
  const { busy, error, send } = useTap();

  useEffect(() => service.watchCurrentCard(setCard), [service]);

  // Got it and Skip lock together, so a double tap can't count for the next card.
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), LOCK_MS);
    return () => clearTimeout(timer);
  }, [locked]);

  // Another tap keeps the toast up longer.
  useEffect(() => {
    if (lastCardTaps === 0) return;
    const timer = setTimeout(() => setLastCardTaps(0), TOAST_MS);
    return () => clearTimeout(timer);
  }, [lastCardTaps]);

  function skip() {
    // There's no other card to move to, so our function doesn't need to know.
    if (room.turn.cardsLeft === 1) setLastCardTaps((taps) => taps + 1);
    else tap("skipCard");
  }

  function tap(action: "gotIt" | "skipCard" | "undoTap") {
    setLocked(action !== "undoTap"); // after an Undo, all buttons work right away
    void send(() => service[action](room.turn.step));
  }

  const isOver = !card || secondsLeft === 0;
  const disabled = isOver || locked;
  const skips = skipsLeft(room);
  return (
    <main className="turn">
      <TopBar title={`Round ${room.round}`} detail={`${room.turn.points} this turn`} help="clue_giver" team={<MyTeam room={room} playerId={service.playerId} />} room={room} />
      <Clock secondsLeft={secondsLeft} />
      <section className="current-card">
        <h1>{card?.title}</h1>
        {card?.description && <p>{card.description}</p>}
      </section>
      <ClueRule room={room} />
      {Number.isFinite(skips) && <p className="skips-left">{skipsText(skips)}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="buttons">
        <div role="status" className="toast">{lastCardTaps > 0 && "This is the last card"}</div>
        <button
          className="undo"
          aria-label={`Undo${room.turn.lastTap === "skip" ? " Skip" : room.turn.lastTap === "got_it" ? " Got it" : ""}`}
          // While a tap is on its way, Undo would still mean the one before.
          disabled={isOver || busy || !canUndo(room, service.playerId)}
          onClick={() => tap("undoTap")}
        >
          <UndoIcon />
        </button>
        <button className="primary got-it" aria-label="Got it" disabled={disabled} onClick={() => tap("gotIt")}>
          <CheckIcon />
        </button>
        <button className="skip" aria-label="Skip" disabled={disabled || skips <= 0} onClick={skip}><SkipIcon /></button>
      </div>
    </main>
  );
}

function skipsText(left: number): string {
  if (left <= 0) return "No skips left this turn";
  return `${left} ${left === 1 ? "skip" : "skips"} left this turn`;
}

function EveryoneElseView({ service, room, secondsLeft }: Props & { secondsLeft: number }) {
  const { team } = room.players[service.playerId]!;
  const giver = room.players[room.turn.clueGiver]!;
  const isMyTeam = giver.team === team;
  return (
    <main className={isMyTeam ? "turn" : "turn other-team"}>
      <TopBar title={`Round ${room.round}`} detail={cardsLeft(room)} help="guessing" team={<MyTeam room={room} playerId={service.playerId} />} room={room} />
      <Clock secondsLeft={secondsLeft} />
      <div className={isMyTeam ? "headline solid" : "headline"} data-team={giver.team}>
        <h1>{isMyTeam ? "Your team is guessing" : "Other team is guessing"}</h1>
        {!isMyTeam && <p><strong>Don't help them</strong></p>}
        <p>{giver.name} is giving clues</p>
        <Guessers room={room} playerId={service.playerId} />
      </div>
      <ClueRule room={room} />
      {room.settings.tapAlerts && <TapToast service={service} room={room} />}
      <div className="bottom"><ScoreBoard room={room} team={team} /></div>
    </main>
  );
}
