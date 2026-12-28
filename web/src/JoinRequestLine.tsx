import { type GameRoom, requestToAnswer } from "@misnomers/shared";
import type { GameService } from "./gameService";
import { CheckIcon, CrossIcon } from "./Icons";
import { RoundButton } from "./RoundButton";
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
      <RoundButton label={`Hide ${name}'s request`} disabled={busy} onClick={() => answer(false)}><CrossIcon /></RoundButton>
      <RoundButton primary label={`Let ${name} in`} disabled={busy} onClick={() => answer(true)}><CheckIcon /></RoundButton>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}
