import type { Room, WordEntry } from "@misnomers/shared";
import { useState } from "react";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

interface Props {
  service: RoomService;
  room: Room;
  onEditWords: (words: WordEntry[]) => void;
}

export function LobbyScreen({ service, room, onEditWords }: Props) {
  const [error, setError] = useState<string>();

  // You first, then by name.
  const players = Object.entries(room.players)
    .map(([id, player]) => ({ id, ...player, isYou: id === service.playerId }))
    .sort((a, b) => Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name));
  const done = players.filter((player) => player.doneWriting);
  const writing = players.filter((player) => !player.doneWriting);

  async function editWords() {
    try {
      onEditWords(await service.myWords(room.code));
    } catch {
      setError(CONNECTION_ERROR);
    }
  }

  const list = (group: typeof players) => (
    <ul className="players">
      {group.map(({ id, name, isYou }) => (
        <li key={id}>{isYou ? <strong>{name} (you)</strong> : name}</li>
      ))}
    </ul>
  );

  return (
    <main>
      <h1 className="room-code">{room.code}</h1>
      <div className="row">
        <h2>Done ({done.length})</h2>
        <button type="button" className="small" onClick={editWords}>Edit my words</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {list(done)}
      {writing.length > 0 && (
        <>
          <h2>Still writing ({writing.length})</h2>
          {list(writing)}
        </>
      )}
      <p className="footer">
        {writing.length === 0
          ? "Everyone here is done."
          : `Waiting for ${writing.length} ${writing.length === 1 ? "person" : "people"} to finish.`}
      </p>
    </main>
  );
}
