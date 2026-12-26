import type { Room } from "@misnomers/shared";
import { useEffect, useState } from "react";
import type { RoomService } from "./roomService";

export function RoomScreen({ service, code }: { service: RoomService; code: string }) {
  const [room, setRoom] = useState<Room>();

  // Like collecting a Flow while the screen is visible. The returned function stops it.
  useEffect(() => service.watchRoom(code, setRoom), [service, code]);

  if (!room) return <main><p>Loading…</p></main>;

  const players = Object.entries(room.players);
  return (
    <main>
      <h1 className="room-code">{room.code}</h1>
      <h2>In the room ({players.length})</h2>
      <ul className="players">
        {players.map(([id, player]) => (
          <li key={id}>
            {id === service.playerId ? <strong>{player.name} (you)</strong> : player.name}
          </li>
        ))}
      </ul>
    </main>
  );
}
