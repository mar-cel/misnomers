import type { Room, Card } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { LobbyScreen } from "./LobbyScreen";
import type { RoomService } from "./roomService";
import { CardsScreen } from "./CardsScreen";

/** Watches the room and picks the screen for this player. */
export function RoomScreen({ service, code }: { service: RoomService; code: string }) {
  const [room, setRoom] = useState<Room>();
  const [cardsToEdit, setCardsToEdit] = useState<Card[]>();

  // Like collecting a Flow while the screen is visible. The returned function stops it.
  useEffect(() => service.watchRoom(code, setRoom), [service, code]);

  if (!room) return <main><p>Loading…</p></main>;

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
  return <LobbyScreen service={service} room={room} onEditCards={setCardsToEdit} />;
}
