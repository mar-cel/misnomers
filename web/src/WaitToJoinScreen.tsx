import type { GameRoom, JoinRequest } from "@misnomers/shared";
import { HelpButton } from "./HelpButton";
import { Logo } from "./Logo";
import { useTap } from "./useTap";

interface Props {
  room: GameRoom;
  request: JoinRequest;
  onCancel: () => Promise<void>;
  onBack: () => void;
}

/** For someone who asked to join a game that has started. The room changes to the game once they're in. */
export function WaitToJoinScreen({ room, request, onCancel, onBack }: Props) {
  const { busy, error, send } = useTap();
  const { title, text } = waitText(room, request);
  return (
    <main>
      <div className="row"><Logo /><HelpButton screen="wait_to_join" /></div>
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="footer">
        {error && <p role="alert" className="error">{error}</p>}
        {request.denied
          ? <button type="button" onClick={onBack}>Back to start</button>
          : <button type="button" disabled={busy} onClick={() => void send(onCancel)}>Cancel</button>}
      </div>
    </main>
  );
}

function waitText({ code, screen }: GameRoom, { accepted, denied }: JoinRequest) {
  const game = <strong>{code}</strong>;
  if (denied) return { title: "Nobody let you in", text: <>You can join the next game if {game} plays again.</> };
  if (screen === "results") return { title: "This game is over", text: <>You'll join if {game} plays again.</> };
  if (accepted) return { title: "You're in!", text: <>You'll join {game} once this turn is over.</> };
  return {
    title: "Waiting for someone to let you in",
    text: <>Anyone in {game} can accept. You'll join once the current turn is over.</>,
  };
}
