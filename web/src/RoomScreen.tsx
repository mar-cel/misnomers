import type { Room, WordEntry } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { LobbyScreen } from "./LobbyScreen";
import type { RoomService } from "./roomService";
import { WordsScreen } from "./WordsScreen";

/** Watches the room and picks the screen for this player. */
export function RoomScreen({ service, code }: { service: RoomService; code: string }) {
  const [room, setRoom] = useState<Room>();
  const [wordsToEdit, setWordsToEdit] = useState<WordEntry[]>();

  // Like collecting a Flow while the screen is visible. The returned function stops it.
  useEffect(() => service.watchRoom(code, setRoom), [service, code]);

  if (!room) return <main><p>Loading…</p></main>;

  if (wordsToEdit || !room.players[service.playerId]?.doneWriting) {
    return (
      <WordsScreen
        key={wordsToEdit ? "edit" : "new"}
        service={service}
        code={code}
        savedWords={wordsToEdit}
        onSubmitted={() => setWordsToEdit(undefined)}
      />
    );
  }
  return <LobbyScreen service={service} room={room} onEditWords={setWordsToEdit} />;
}
