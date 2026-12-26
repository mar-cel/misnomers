import { type GameRoom, isVoting } from "@misnomers/shared";
import { useEffect, useRef, useState } from "react";
import { BetweenRoundsScreen } from "./BetweenRoundsScreen";
import { BetweenTurnsScreen } from "./BetweenTurnsScreen";
import type { GameService } from "./gameService";
import { ResultsScreen } from "./ResultsScreen";
import { TeamsScreen } from "./TeamsScreen";
import { alertTurnOver } from "./turnOverAlert";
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
  useTurnOverAlert(room?.screen);
  useKeepScreenOn(room !== undefined && (room.screen === "turn" || isVoting(room)));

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

/** Alerts every phone once, when time runs out or the last card is guessed. */
function useTurnOverAlert(screen: GameRoom["screen"] | undefined) {
  const last = useRef(screen);
  useEffect(() => {
    if (last.current === "turn" && screen !== "turn") alertTurnOver();
    last.current = screen;
  }, [screen]);
}
