import { MIN_PLAYERS, type PlayerId, type Room } from "@misnomers/shared";
import { useState } from "react";
import { CardCountSuggestion } from "./CardCountSuggestion";
import { ConfirmDialog } from "./ConfirmDialog";
import { CheckIcon, ClockIcon, CrossIcon, PencilIcon } from "./Icons";
import type { RoomService } from "./roomService";
import { RoomTop } from "./RoomTop";

interface Props {
  service: RoomService;
  room: Room;
  onEditCards: () => void;
  onOpenSettings: () => void;
  onLeave: () => Promise<void>;
}

export function LobbyScreen({ service, room, onEditCards, onOpenSettings, onLeave }: Props) {
  const [removingId, setRemovingId] = useState<PlayerId>();
  const [leaving, setLeaving] = useState(false);
  const removing = removingId && room.players[removingId]; // gone once they're removed

  const place = (player: { isYou: boolean; doneWriting?: boolean }) => (player.isYou ? 0 : player.doneWriting ? 2 : 1);
  // You first, then whoever is still writing, then by name.
  const players = Object.entries(room.players)
    .map(([id, player]) => ({ id, ...player, isYou: id === service.playerId }))
    .sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));
  const writing = players.filter((player) => !player.doneWriting);

  return (
    <main>
      <RoomTop code={room.code} settings={room.settings} onOpenSettings={onOpenSettings} />
      <h2 className="section-title">Players <span>{players.length}</span></h2>
      <ul className="list">
        {players.map(({ id, name, isYou, doneWriting }) => (
          <li key={id}>
            {doneWriting
              ? <i className="state done" role="img" aria-label="Done"><CheckIcon /></i>
              : <i className="state" role="img" aria-label="Still writing"><ClockIcon /></i>}
            {isYou ? <strong>{name}</strong> : <span>{name}</span>}
            {isYou && (
              <button type="button" className="plain" aria-label="Edit my cards" onClick={onEditCards}>
                <PencilIcon />
              </button>
            )}
            <button
              type="button"
              className="plain"
              aria-label={isYou ? "Leave this game" : `Remove ${name}`}
              onClick={() => (isYou ? setLeaving(true) : setRemovingId(id))}
            >
              <CrossIcon />
            </button>
          </li>
        ))}
      </ul>
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          text="Their cards are deleted. They can join again with the code until the game starts."
          cancelLabel="Cancel"
          confirmLabel="Remove"
          onConfirm={() => service.removePlayer(room.code, removingId)}
          onClose={() => setRemovingId(undefined)}
        />
      )}
      {leaving && (
        <ConfirmDialog
          title="Leave this game?"
          text="Your name and cards are deleted. You can join again with the code until the game starts."
          cancelLabel="Cancel"
          confirmLabel="Leave"
          onConfirm={onLeave}
          onClose={() => setLeaving(false)}
        />
      )}
      <div className="sticky">
        {room.players[service.playerId]?.doneWriting
          ? <StartGame service={service} room={room} writing={writing} />
          : <button type="button" className="primary" onClick={onEditCards}>Write my cards</button>}
      </div>
    </main>
  );
}

interface StartGameProps {
  service: RoomService;
  room: Room;
  writing: { id: PlayerId; name: string }[];
}

function StartGame({ service, room, writing }: StartGameProps) {
  const [confirming, setConfirming] = useState(false);
  const playerCount = Object.keys(room.players).length;
  const missingCount = MIN_PLAYERS - playerCount;

  // The pop-up goes away too if someone joins while it's open.
  if (writing.length > 0) {
    const waiting = <strong>Waiting for {writing.length === 1 ? writing[0]!.name : people(writing.length)}.</strong>;
    const enoughDone = playerCount - writing.length >= MIN_PLAYERS;
    if (!enoughDone) return <div className="waiting">{waiting}</div>;
    // The key closes the pop-up when someone finishes or joins, because it names the people left out.
    return (
      <div className="waiting">
        {waiting}
        <StartWithout key={writing.map(({ id }) => id).join()} service={service} room={room} writing={writing} />
      </div>
    );
  }
  if (missingCount > 0) return <div className="waiting"><strong>Waiting for {people(missingCount, "more ")}.</strong></div>;

  return (
    <>
      <CardCountSuggestion service={service} room={room} />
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

function StartWithout({ service, room, writing }: StartGameProps) {
  const [confirming, setConfirming] = useState(false);
  const label = `Start without ${writing.length === 1 ? writing[0]!.name : people(writing.length)}`;
  const names = writing.map(({ name }) => name).join(", ");
  return (
    <>
      <button type="button" className="link" onClick={() => setConfirming(true)}>Start without them?</button>
      {confirming && (
        <ConfirmDialog
          title={`${label}?`}
          text={`Still writing: ${names}. Nobody can join after this, until you play again.`}
          cancelLabel="Not yet"
          confirmLabel="Start"
          onConfirm={() => service.startGame(room.code, { withoutIds: writing.map(({ id }) => id) })}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}

function people(count: number, before = "") {
  return `${count} ${before}${count === 1 ? "person" : "people"}`;
}
