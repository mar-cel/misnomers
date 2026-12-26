import {
  createRoom,
  DEFAULT_ROUNDS,
  type Game,
  type PlayerId,
  startGame,
} from "@misnomers/shared";
import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createFakeGame } from "./fakeGameService";
import { GameScreen } from "./GameScreen";
import { startLook } from "./look";
import "./styles.css";

// Dev only: play the turn screens alone, without Firebase. Not in the built app.

const NAMES = ["Marcel", "Fay", "Cleo", "Ben", "Ana", "Hana"];
const CARDS = [
  { title: "Grandma's casserole", description: "The one nobody finishes at Thanksgiving" },
  { title: "Hot yoga" },
  { title: "Ben's old van", description: "It only started when you sang to it" },
  { title: "Karaoke night" },
  { title: "Losing your keys" },
  { title: "Airport sushi", description: "Hana still talks about it" },
];

function newGame(turnSeconds: number): Game {
  const players = Object.fromEntries(NAMES.map((name, i) => [`p${i + 1}`, { name }]));
  const room = { ...createRoom("FROG"), players };
  const result = startGame(room, CARDS, { cardsPerPlayer: 4, turnSeconds, rounds: DEFAULT_ROUNDS }, Math.random);
  if (!result.ok) throw new Error(result.error);
  return result.game;
}

function Demo() {
  const [turnSeconds, setTurnSeconds] = useState(60);
  const [gameNumber, setGameNumber] = useState(1);
  const game = useMemo(() => createFakeGame(newGame(turnSeconds)), [turnSeconds, gameNumber]);
  const [playerId, setPlayerId] = useState<PlayerId>(() => game.current().room.turn.clueGiver);
  const service = useMemo(() => game.phone(playerId), [game, playerId]);

  function viewAs(isClueGiver: boolean) {
    const { players, turn } = game.current().room;
    setPlayerId(Object.keys(players).find((id) => (id === turn.clueGiver) === isClueGiver)!);
  }

  return (
    <>
      <nav className="demo-bar">
        <button onClick={() => viewAs(true)}>Clue giver</button>
        <button onClick={() => viewAs(false)}>Someone else</button>
        <button onClick={() => setTurnSeconds(turnSeconds === 60 ? 10 : 60)}>
          {turnSeconds}s turns
        </button>
        <button onClick={() => setGameNumber(gameNumber + 1)}>Restart</button>
      </nav>
      <GameScreen
        key={`${gameNumber}-${turnSeconds}-${playerId}`}
        service={service}
        onNewGame={() => setGameNumber(gameNumber + 1)}
      />
    </>
  );
}

const style = document.createElement("style");
style.textContent = `
  .demo-bar { display: flex; gap: 6px; height: 44px; padding: 6px; background: var(--notice); }
  .demo-bar button { flex: 1; min-height: 32px; border-width: 1px; font-size: 13px; }
  main { min-height: calc(100dvh - 44px); }
`;
document.head.append(style);

startLook();
createRoot(document.getElementById("root")!).render(<StrictMode><Demo /></StrictMode>);
