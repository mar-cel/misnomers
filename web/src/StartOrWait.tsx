import { type GameRoom, nextIfSkipped } from "@misnomers/shared";
import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { GameService } from "./gameService";
import { unlockSound } from "./timeUpSound";
import { useTap } from "./useTap";

interface Props {
  service: GameService;
  room: GameRoom;
  startLabel: string;
}

/** Bottom of every waiting screen: Start for who's up next, "not here?" for everyone else. */
export function StartOrWait({ service, room, startLabel }: Props) {
  const { clueGiver } = room.turn;
  if (clueGiver === service.playerId) return <StartButton service={service} label={startLabel} />;
  // The key gives each player a fresh pop-up, so an open one never switches to someone else.
  return <NotHere key={clueGiver} service={service} room={room} />;
}

function StartButton({ service, label }: { service: GameService; label: string }) {
  const { busy, error, send } = useTap();
  return (
    <div className="bottom">
      {error && <p role="alert" className="error">{error}</p>}
      <button
        className="primary start"
        disabled={busy}
        onClick={() => {
          unlockSound();
          void send(() => service.startTurn());
        }}
      >
        {label}
      </button>
    </div>
  );
}

function NotHere({ service, room }: { service: GameService; room: GameRoom }) {
  const [open, setOpen] = useState(false);
  const missingId = room.turn.clueGiver;
  const missing = room.players[missingId]!;
  return (
    <div className="bottom">
      <button className="link" onClick={() => setOpen(true)}>{missing.name} not here?</button>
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
  const missingId = room.turn.clueGiver;
  const missing = room.players[missingId]!;
  const next = room.players[nextIfSkipped(room)]!;
  return (
    <ConfirmDialog
      title={`Skip ${missing.name}'s turn?`}
      text={`${next.name} goes next for Team ${missing.team}. ${missing.name} stays in the order.`}
      cancelLabel="Wait"
      confirmLabel="Skip"
      onConfirm={() => service.skipPlayer(missingId)}
      onClose={onClose}
    />
  );
}
