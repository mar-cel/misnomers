import { DENIED_MS, type GameRoom, type JoinRequest } from "@misnomers/shared";
import { useMemo } from "react";
import { clockText } from "./Clock";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
import type { RoomService } from "./roomService";
import { useSecondsLeft } from "./useSecondsLeft";
import { useTap } from "./useTap";

interface Props {
  service: RoomService;
  room: GameRoom;
  request: JoinRequest;
  onCancel: () => Promise<void>;
  onBack: () => void;
  /** The name can't be used anymore, so they need to pick another one. */
  onRename: () => void;
}

/** For someone who asked to join a game that has started. The room changes to the game once they're in. */
export function WaitToJoinScreen({ service, room, request, onCancel, onBack, onRename }: Props) {
  const { busy, error, send } = useTap();
  const { title, text } = waitText(room, request);
  return (
    <main>
      <div className="row"><Logo /><HelpButton screen="wait_to_join" /></div>
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="footer">
        {error && <p role="alert" className="error">{error}</p>}
        {request.deniedUntil === undefined
          ? <button type="button" disabled={busy} onClick={() => void send(onCancel)}>Cancel</button>
          : (
            <>
              <AskAgain service={service} code={room.code} name={request.name} deniedUntil={request.deniedUntil} onRename={onRename} />
              <button type="button" onClick={onBack}>Back to start</button>
            </>
          )}
      </div>
    </main>
  );
}

function waitText({ code, screen }: GameRoom, { accepted, deniedUntil }: JoinRequest) {
  const game = <strong>{code}</strong>;
  if (deniedUntil !== undefined) return { title: "Nobody let you in", text: <>If {game} plays again, you can join right away.</> };
  if (screen === "results") return { title: "This game is over", text: <>You'll join if {game} plays again.</> };
  if (accepted) return { title: "You're in!", text: <>You'll join {game} once this turn is over.</> };
  return {
    title: "Waiting for someone to let you in",
    text: <>Anyone in {game} can accept. You'll join once the current turn is over.</>,
  };
}

interface AskAgainProps {
  service: RoomService;
  code: string;
  name: string;
  deniedUntil: number;
  onRename: () => void;
}

/** Counts down until they can ask again. Our function checks the time too. */
function AskAgain({ service, code, name, deniedUntil, onRename }: AskAgainProps) {
  const { busy, error, send } = useTap();
  const game = useMemo(() => service.openGame(code), [service, code]);
  const secondsLeft = useSecondsLeft(game, deniedUntil - DENIED_MS, DENIED_MS / 1000, null);

  async function ask() {
    const result = await service.joinRoom(code, name, true);
    if (!result.ok && result.error === "name_taken") onRename();
  }

  if (secondsLeft > 0) return <button type="button" className="countdown" disabled>Ask again in {clockText(secondsLeft)}</button>;
  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="button" className="primary" disabled={busy} onClick={() => void send(ask)}>Ask again</button>
    </>
  );
}
