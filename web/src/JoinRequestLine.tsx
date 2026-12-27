import { type GameRoom, requestToAnswer } from "@misnomers/shared";
import type { GameService } from "./gameService";
import { CheckIcon, CrossIcon } from "./Icons";
import { useTap } from "./useTap";

/** Someone wants to join. Stays on every game screen until someone lets them in, or this player taps the cross. */
export function JoinRequestLine({ service, room }: { service: GameService; room: GameRoom }) {
  const { busy, error, send } = useTap();
  const request = requestToAnswer(room, service.playerId);
  if (!request) return null;

  const { id, name } = request;
  const answer = (accept: boolean) => void send(() => service.answerRequest(id, accept));
  return (
    <div className="notice join-request">
      <p role="status"><strong>{name}</strong> wants to join</p>
      <button type="button" className="round" aria-label={`Hide ${name}'s request`} disabled={busy} onClick={() => answer(false)}>
        <CrossIcon />
      </button>
      <button type="button" className="round primary" aria-label={`Let ${name} in`} disabled={busy} onClick={() => answer(true)}>
        <CheckIcon />
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
