import { battingOrder, type GameRoom, type Team, teamName } from "@misnomers/shared";
import { ClueRule, TeamIcon, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { NameTeam, NamingStatus } from "./NameTeam";
import { StartOrWait } from "./StartOrWait";
import { useTap } from "./useTap";

export function TeamsScreen({ service, room }: { service: GameService; room: GameRoom }) {
  const me = room.players[service.playerId]!;
  const first = room.players[room.turn.clueGiver]!;
  const { busy, error, send } = useTap();
  const isFirst = room.turn.clueGiver === service.playerId;
  return (
    <main>
      <TopBar title="Teams" help="teams" />
      <div className="headline solid" data-team={me.team}>
        <h1><NameTeam service={service} room={room} prefix="You're on" /></h1>
        <NamingStatus service={service} room={room} />
      </div>
      <p>Picked at random. The numbers are the order for giving clues, all game.</p>
      <div className="teams">
        <TeamList service={service} room={room} team="A" />
        <TeamList service={service} room={room} team="B" />
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="button" disabled={busy} onClick={() => void send(() => service.shuffleTeams())}>
        Shuffle teams
      </button>
      <p>{teamName(room, first.team)} will go first.</p>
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
      <h2><TeamIcon room={room} team={team} /> {teamName(room, team)}</h2>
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
