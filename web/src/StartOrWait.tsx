import { canRemove, type GameRoom, isVoting, MIN_TEAM_SIZE, nextIfSkipped, teamName } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { GameService } from "./gameService";
import { useTap } from "./useTap";
import { VoteStatus } from "./VoteStatus";

interface Props {
  service: GameService;
  room: GameRoom;
  startLabel: string;
  /** Says who everyone is waiting for, on screens that don't already. */
  showWaiting?: boolean;
}

/** Bottom of every waiting screen: Start for who's up next, "not here?" for everyone else. */
export function StartOrWait({ service, room, startLabel, showWaiting }: Props) {
  const { clueGiver } = room.turn;
  if (isVoting(room)) return <VoteStatus room={room} />;
  if (clueGiver === service.playerId) return <StartButton service={service} label={startLabel} />;
  // The key gives each player a fresh pop-up, so an open one never switches to someone else.
  return <NotHere key={clueGiver} service={service} room={room} showWaiting={showWaiting} />;
}

function StartButton({ service, label }: { service: GameService; label: string }) {
  const { busy, error, send } = useTap();
  return (
    <div className="bottom">
      {error && <p role="alert" className="error">{error}</p>}
      <button
        className="primary start"
        disabled={busy}
        onClick={() => void send(() => service.startTurn())}
      >
        {label}
      </button>
    </div>
  );
}

function NotHere({ service, room, showWaiting }: Omit<Props, "startLabel">) {
  const [open, setOpen] = useState(false);
  const missingId = room.turn.clueGiver;
  const missing = room.players[missingId]!;
  return (
    <div className="bottom">
      <div className="waiting">
        {showWaiting && <strong>Waiting for {missing.name}.</strong>}
        <button className="link" aria-label={`${missing.name} not here?`} onClick={() => setOpen(true)}>
          {showWaiting ? "Not here?" : `${missing.name} not here?`}
        </button>
      </div>
      {open && (
        <SkipPlayerDialog service={service} room={room} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}

interface DialogProps {
  service: GameService;
  room: GameRoom;
  onClose: () => void;
}

function SkipPlayerDialog({ service, room, onClose }: DialogProps) {
  const [removing, setRemoving] = useState(false);
  const missingId = room.turn.clueGiver;
  const missing = room.players[missingId]!;
  const next = room.players[nextIfSkipped(room)]!;

  if (removing) {
    return (
      <ConfirmDialog
        key="remove"
        title={`Remove ${missing.name}?`}
        text={`They're out for the rest of this game and can't rejoin it. Their cards stay in the deck.`}
        cancelLabel="Cancel"
        confirmLabel="Remove"
        onConfirm={() => service.removePlayer(missingId)}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      key="skip"
      title={`Skip ${missing.name}'s turn?`}
      text={`${next.name} goes next for ${teamName(room, missing.team)}. ${missing.name} stays in the order.`}
      cancelLabel="Cancel"
      confirmLabel="Skip"
      onConfirm={() => service.skipPlayer(missingId)}
      onClose={onClose}
    >
      {canRemove(room, missingId)
        ? <button className="link" onClick={() => setRemoving(true)}>Remove {missing.name} from the game</button>
        : <p>You can't remove them, because each team needs {MIN_TEAM_SIZE} people.</p>}
    </ConfirmDialog>
  );
}
