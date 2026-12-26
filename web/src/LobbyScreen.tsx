import { type Card, MIN_PLAYERS, type Room } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { CONNECTION_ERROR, type RoomService } from "./roomService";

interface Props {
  service: RoomService;
  room: Room;
  onEditCards: (cards: Card[]) => void;
}

export function LobbyScreen({ service, room, onEditCards }: Props) {
  const [error, setError] = useState<string>();

  // You first, then by name.
  const players = Object.entries(room.players)
    .map(([id, player]) => ({ id, ...player, isYou: id === service.playerId }))
    .sort((a, b) => Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name));
  const done = players.filter((player) => player.doneWriting);
  const writing = players.filter((player) => !player.doneWriting);

  async function editCards() {
    try {
      onEditCards(await service.myCards(room.code));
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
        <button type="button" className="small" onClick={editCards}>Edit my cards</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {list(done)}
      {writing.length > 0 && (
        <>
          <h2>Still writing ({writing.length})</h2>
          {list(writing)}
        </>
      )}
      <div className="footer">
        <StartGame service={service} room={room} writingCount={writing.length} />
      </div>
    </main>
  );
}

interface StartGameProps {
  service: RoomService;
  room: Room;
  writingCount: number;
}

function StartGame({ service, room, writingCount }: StartGameProps) {
  const [confirming, setConfirming] = useState(false);
  const playerCount = Object.keys(room.players).length;
  const missingCount = MIN_PLAYERS - playerCount;

  // The pop-up goes away too if someone joins while it's open.
  if (writingCount > 0) return <p>Waiting for {people(writingCount)} to finish.</p>;
  if (missingCount > 0) return <p>Everyone here is done. You need {people(missingCount, "more ")} to start.</p>;

  return (
    <>
      <p>Everyone here is done. Anyone can start.</p>
      <button type="button" className="primary" onClick={() => setConfirming(true)}>Start game</button>
      {confirming && (
        <ConfirmDialog
          title={`Start with ${playerCount} players?`}
          text="Nobody can join or change their cards after this."
          cancelLabel="Not yet"
          confirmLabel="Start"
          onConfirm={() => service.startGame(room.code)}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}

function people(count: number, before = "") {
  return `${count} ${before}${count === 1 ? "person" : "people"}`;
}
