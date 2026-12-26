import type { GameRoom, WordEntry } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { ClueRule, ScoreBoard, TopBar, wordsLeft } from "./GameParts";
import type { GameService } from "./gameService";
import { useSecondsLeft } from "./useSecondsLeft";
import { useTap } from "./useTap";

const LOCK_MS = 1000;

interface Props {
  service: GameService;
  room: GameRoom;
}

export function TurnScreen({ service, room }: Props) {
  const secondsLeft = useSecondsLeft(service, room);
  return room.turn.clueGiver === service.playerId
    ? <ClueGiverView service={service} room={room} secondsLeft={secondsLeft} />
    : <EveryoneElseView room={room} secondsLeft={secondsLeft} />;
}

function ClueGiverView({ service, room, secondsLeft }: Props & { secondsLeft: number }) {
  const [word, setWord] = useState<WordEntry | null>(null);
  const [locked, setLocked] = useState(false);
  const { error, send } = useTap();

  useEffect(() => service.watchCurrentWord(setWord), [service]);

  // Got it and Skip lock together, so a double tap can't count for the next word.
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), LOCK_MS);
    return () => clearTimeout(timer);
  }, [locked]);

  function tap(action: "gotIt" | "skipWord") {
    setLocked(true);
    void send(() => service[action](room.turn.step));
  }

  const disabled = locked || !word || secondsLeft === 0;
  return (
    <main className="turn">
      <TopBar title={`Round ${room.round}`} detail={`${room.turn.points} this turn`} />
      <Clock secondsLeft={secondsLeft} />
      <section className="word-card">
        <h1>{word?.word}</h1>
        {word?.description && <p>{word.description}</p>}
      </section>
      <ClueRule room={room} />
      {error && <p role="alert" className="error">{error}</p>}
      <div className="buttons">
        <button disabled={disabled} onClick={() => tap("skipWord")}>Skip</button>
        <button className="primary got-it" disabled={disabled} onClick={() => tap("gotIt")}>
          Got it
        </button>
      </div>
    </main>
  );
}

function EveryoneElseView({ room, secondsLeft }: { room: GameRoom; secondsLeft: number }) {
  const giver = room.players[room.turn.clueGiver]!;
  return (
    <main className="turn">
      <TopBar title={`Round ${room.round}`} detail={wordsLeft(room)} />
      <Clock secondsLeft={secondsLeft} />
      <div className="headline">
        <h1>Team {giver.team} is guessing</h1>
        <p>{giver.name} is giving clues</p>
      </div>
      <ClueRule room={room} />
      <div className="bottom"><ScoreBoard room={room} /></div>
    </main>
  );
}

function Clock({ secondsLeft }: { secondsLeft: number }) {
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  return <div role="timer" className="clock">{minutes}:{seconds}</div>;
}
