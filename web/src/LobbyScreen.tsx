import { MIN_PLAYERS, type PlayerId, type Room } from "@misnomers/shared";
import { useState } from "react";
import { CardCountSuggestion } from "./CardCountSuggestion";
import { ConfirmDialog } from "./ConfirmDialog";
import { HelpButton } from "./HelpButton";
import type { RoomService } from "./roomService";
import { ShareButtons } from "./ShareButtons";
import { settingsText } from "./settingsText";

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

  // You first, then by name.
  const players = Object.entries(room.players)
    .map(([id, player]) => ({ id, ...player, isYou: id === service.playerId }))
    .sort((a, b) => Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name));
  const done = players.filter((player) => player.doneWriting);
  const writing = players.filter((player) => !player.doneWriting);

  const list = (group: typeof players, isDone: boolean) => (
    <ul className={isDone ? "players done" : "players"}>
      {group.map(({ id, name, isYou }) => (
        <li key={id}>
          {isYou ? <strong>{name} (you)</strong> : <span>{name}</span>}
          <button
            type="button"
            aria-label={isYou ? "Leave this game" : `Remove ${name}`}
            onClick={() => (isYou ? setLeaving(true) : setRemovingId(id))}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <main>
      <div className="row">
        <h1 className="room-code">{room.code}</h1>
        <HelpButton screen="lobby" />
      </div>
      <ShareButtons code={room.code} />
      <section className="card row">
        <div>
          <h2>Settings</h2>
          <p>{settingsText(room.settings)}</p>
        </div>
        <button type="button" className="small" onClick={onOpenSettings}>Change</button>
      </section>
      {players.some(({ team }) => team) && (
        <p>You get new random teams when the game starts.</p>
      )}
      <div className="row">
        <h2>Done ({done.length})</h2>
        <button type="button" className="small" onClick={onEditCards}>Edit my cards</button>
      </div>
      {list(done, true)}
      {writing.length > 0 && (
        <>
          <h2>Still writing ({writing.length})</h2>
          {list(writing, false)}
        </>
      )}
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
      <div className="footer">
        <StartGame service={service} room={room} writing={writing} />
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
    const waiting = <p>Waiting for {people(writing.length)} to finish.</p>;
    const enoughDone = playerCount - writing.length >= MIN_PLAYERS;
    if (!enoughDone || !room.players[service.playerId]?.doneWriting) return waiting;
    // The key closes the pop-up when someone finishes or joins, because it names the people left out.
    return (
      <>
        {waiting}
        <StartWithout key={writing.map(({ id }) => id).join()} service={service} room={room} writing={writing} />
      </>
    );
  }
  if (missingCount > 0) return <p>Everyone here is done. You need {people(missingCount, "more ")} to start.</p>;

  return (
    <>
      <CardCountSuggestion service={service} room={room} />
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

function StartWithout({ service, room, writing }: StartGameProps) {
  const [confirming, setConfirming] = useState(false);
  const label = `Start without ${writing.length === 1 ? writing[0]!.name : people(writing.length)}`;
  const names = writing.map(({ name }) => name).join(", ");
  return (
    <>
      <button type="button" onClick={() => setConfirming(true)}>{label}</button>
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
