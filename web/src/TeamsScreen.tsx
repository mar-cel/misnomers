import { battingOrder, type GameRoom, type Team } from "@misnomers/shared";
import { ClueRule, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { StartOrWait } from "./StartOrWait";

export function TeamsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const me = room.players[service.playerId]!;
  const first = room.players[room.turn.clueGiver]!;
  const isFirst = room.turn.clueGiver === service.playerId;
  return (
    <main>
      <TopBar title="Teams" help="teams" />
      <div className="headline solid" data-team={me.team}>
        <h1>You're on Team {me.team}</h1>
      </div>
      <p>Picked at random. The numbers are the order for giving clues, all game.</p>
      <div className="teams">
        <TeamList service={service} room={room} team="A" />
        <TeamList service={service} room={room} team="B" />
      </div>
      <p>Team {first.team} goes first.</p>
      <ClueRule room={room} />
      <strong className="up-next">
        {isFirst ? "You give the first clues" : `Waiting for ${first.name}`}
      </strong>
      <StartOrWait service={service} room={room} startLabel="Start my turn" />
    </main>
  );
}

function TeamList({ service, room, team }: { service: GameService; room: GameRoom; team: Team }) {
  return (
    <section data-team={team}>
      <h2>Team {team}</h2>
      <ol>
        {battingOrder(room.players, team).map((id) => (
          <li key={id}>
            {id === service.playerId
              ? <strong>{room.players[id]!.name} (you)</strong>
              : room.players[id]!.name}
          </li>
        ))}
      </ol>
    </section>
  );
}
