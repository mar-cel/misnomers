import { type GameRoom, DEBUG_TURN_SECONDS, type PlayerId, type Room } from "@misnomers/shared";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { RoomScreen } from "../RoomScreen";
import type { RoomService } from "../roomService";
import { type Goal, playTo } from "./autoPlay";
import "./debug.css";
import { type Connect, fillRoom, signInPlayers } from "./fillRoom";
import { FAKE_NAMES } from "./sampleCards";

const GOALS: Record<Goal, string> = {
  round_end: "End of this round",
  last_card: "Last card of the last round",
  results: "Results",
  tie: "Tied results",
};

interface DebugGame {
  code: string;
  phones: RoomService[];
  shortTurns: boolean;
}

/** Test a whole game alone. Every fake player is a separate sign-in held by this page. */
export function DebugScreen({ connect }: { connect: Connect }) {
  const [game, setGame] = useState<DebugGame>();
  return game
    ? <DebugRoom game={game} onExit={() => setGame(undefined)} />
    : <SetupScreen connect={connect} onReady={setGame} />;
}

interface SetupProps {
  connect: Connect;
  onReady: (game: DebugGame) => void;
}

function SetupScreen({ connect, onReady }: SetupProps) {
  const [count, setCount] = useState(6);
  const [code, setCode] = useState("");
  const [shortTurns, setShortTurns] = useState(true);
  const { busy, error, run } = useAction();

  function start(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const phones = await signInPlayers(connect, count);
      onReady({ code: await fillRoom(phones, code || undefined), phones, shortTurns });
    });
  }

  return (
    <main>
      <h1>Debug mode</h1>
      <p>Fills a game with fake players and sample cards.</p>
      <form onSubmit={start}>
        <label>
          Fake players
          <input
            type="number"
            min={1}
            max={FAKE_NAMES.length}
            required
            value={count || ""}
            onChange={(event) => setCount(event.target.valueAsNumber)}
          />
        </label>
        <label>
          Add them to this game (optional)
          <input
            placeholder="4 letters"
            pattern="[A-Z]{4}"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={shortTurns}
            onChange={(event) => setShortTurns(event.target.checked)}
          />
          {DEBUG_TURN_SECONDS}-second turns
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Filling…" : "Fill the game"}</button>
      </form>
    </main>
  );
}

function DebugRoom({ game, onExit }: { game: DebugGame; onExit: () => void }) {
  const { code, phones, shortTurns } = game;
  const [room, setRoom] = useState<Room | GameRoom>();
  const [viewAs, setViewAs] = useState<PlayerId>(phones[0]!.playerId);
  const { busy, error, run } = useAction();

  useEffect(() => phones[0]!.watchRoom(code, setRoom), [phones, code]);

  // The real screens, with only the turn length changed. The game stays out of the history.
  const phone = useMemo((): RoomService => {
    const service = phones.find(({ playerId }) => playerId === viewAs)!;
    return { ...service, startGame: () => service.startGame(code, { shortTurns, debug: true }) };
  }, [phones, viewAs, shortTurns, code]);

  const clueGiver = room && "turn" in room ? room.turn.clueGiver : undefined;
  const canViewClueGiver = phones.some(({ playerId }) => playerId === clueGiver);

  function jumpTo(goal: Goal) {
    void run(async () => {
      if (room?.screen === "lobby") await phone.startGame(code);
      const started = await phone.findRoom(code);
      if (started?.screen === "lobby") {
        throw new Error("Can't start yet. It needs 4 players, all done writing.");
      }
      await playTo(goal, phones, code);
    });
  }

  return (
    <>
      <nav className="debug-bar">
        <select aria-label="View as" value={viewAs} onChange={(event) => setViewAs(event.target.value)}>
          {phones.map(({ playerId }) => (
            <option key={playerId} value={playerId}>
              {room?.players[playerId]?.name}{playerId === clueGiver && " (clue giver)"}
            </option>
          ))}
        </select>
        <button disabled={!canViewClueGiver} onClick={() => setViewAs(clueGiver!)}>Clue giver</button>
        <select
          aria-label="Jump to"
          value=""
          disabled={busy || room?.screen === "results"}
          onChange={(event) => jumpTo(event.target.value as Goal)}
        >
          <option value="" disabled>{busy ? "Playing…" : "Jump to…"}</option>
          {Object.entries(GOALS).map(([goal, label]) => <option key={goal} value={goal}>{label}</option>)}
        </select>
        <button onClick={onExit}>New</button>
        {error && <p role="alert" className="error">{error}</p>}
      </nav>
      <RoomScreen key={viewAs} service={phone} code={code} onNewGame={onExit} onJoinAgain={onExit} />
    </>
  );
}

/** Tracks one action at a time, and shows the real error because this is for us, not players. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
    setBusy(false);
  }

  return { busy, error, run };
}
