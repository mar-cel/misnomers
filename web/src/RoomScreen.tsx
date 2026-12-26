import type { Card, GameRoom, Room } from "@misnomers/shared";
import { useEffect, useMemo, useState } from "react";
import { GameScreen } from "./GameScreen";
import { LobbyScreen } from "./LobbyScreen";
import type { RoomService } from "./roomService";
import { CardsScreen } from "./CardsScreen";

/** Watches the room and picks the screen for this player. */
export function RoomScreen({ service, code }: { service: RoomService; code: string }) {
  const [room, setRoom] = useState<Room | GameRoom>();
  const [cardsToEdit, setCardsToEdit] = useState<Card[]>();

  // Like collecting a Flow while the screen is visible. The returned function stops it.
  useEffect(() => service.watchRoom(code, setRoom), [service, code]);

  if (!room) return <main><p>Loading…</p></main>;

  // Checked first, so someone still editing their cards moves on with everyone else.
  if (room.screen !== "lobby") return <StartedGame service={service} code={code} />;

  if (cardsToEdit || !room.players[service.playerId]?.doneWriting) {
    return (
      <CardsScreen
        key={cardsToEdit ? "edit" : "new"}
        service={service}
        code={code}
        savedCards={cardsToEdit}
        onSubmitted={() => setCardsToEdit(undefined)}
      />
    );
  }
  return <LobbyScreen service={service} room={room as Room} onEditCards={setCardsToEdit} />;
}

function StartedGame({ service, code }: { service: RoomService; code: string }) {
  const game = useMemo(() => service.openGame(code), [service, code]);
  return <GameScreen service={game} />;
}
