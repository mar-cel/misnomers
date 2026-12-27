import { isInRoom } from "@misnomers/shared";
import { useEffect, useState } from "react";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

interface Props {
  service: RoomService;
  code: string;
  onRoomFound: (code: string, joined: boolean) => void;
  onBack: () => void;
}

/** Opens the game named in the page's address. A refresh lands here too. */
export function OpenLinkScreen({ service, code, onRoomFound, onBack }: Props) {
  const [error, setError] = useState<string>();

  useEffect(() => {
    let left = false; // Like a cancelled coroutine: ignore an answer that comes too late.
    service.findRoom(code).then(
      (room) => {
        if (left) return;
        if (room) onRoomFound(code, isInRoom(room, service.playerId));
        else setError(`There's no game called ${code}.`);
      },
      () => !left && setError(CONNECTION_ERROR),
    );
    return () => {
      left = true;
    };
  }, [service, code]);

  if (!error) return <main><p>Loading…</p></main>;
  return (
    <main>
      <p role="alert" className="error">{error}</p>
      <button type="button" onClick={onBack}>Back to start</button>
    </main>
  );
}
