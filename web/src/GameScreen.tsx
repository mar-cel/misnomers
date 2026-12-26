import type { GameRoom } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";
import { BetweenRoundsScreen } from "./BetweenRoundsScreen";
import { BetweenTurnsScreen } from "./BetweenTurnsScreen";
import type { GameService } from "./gameService";
import { ResultsScreen } from "./ResultsScreen";
import { TeamsScreen } from "./TeamsScreen";
import { playTimeUp } from "./timeUpSound";
import { TurnScreen } from "./TurnScreen";
import { useKeepScreenOn } from "./useKeepScreenOn";
import "./game.css";

interface Props {
  service: GameService;
  onNewGame: () => void;
}

/** Everything after the lobby. The room says which screen to show. */
export function GameScreen({ service, onNewGame }: Props) {
  const [room, setRoom] = useState<GameRoom>();
  useEffect(() => service.watchGame(setRoom), [service]);
  useTimeUpSound(service, room);
  useKeepScreenOn(room?.screen === "turn");

  // Without this player, RoomScreen is about to say they were removed.
  if (!room?.players[service.playerId]) return <main><p>Loading…</p></main>;

  switch (room.screen) {
    case "teams":
      return <TeamsScreen service={service} room={room} />;
    case "turn":
      return <TurnScreen service={service} room={room} />;
    case "between_turns":
      return <BetweenTurnsScreen service={service} room={room} />;
    case "between_rounds":
      return <BetweenRoundsScreen service={service} room={room} />;
    case "results":
      return (
        <ResultsScreen service={service} room={room} onNewGame={onNewGame} />
      );
  }
}

/** Plays once, on the clue giver's phone. Only running out of time leads from turn to between_turns. */
function useTimeUpSound(service: GameService, room: GameRoom | undefined) {
  const lastScreen = useRef(room?.screen);
  useEffect(() => {
    const ranOut = lastScreen.current === "turn" && room?.screen === "between_turns";
    if (ranOut && room.lastTurn?.clueGiver === service.playerId) playTimeUp();
    lastScreen.current = room?.screen;
  }, [service, room]);
}
