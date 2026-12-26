import { battingOrder, type GameRoom, type Team, teamName } from "@misnomers/shared";
import { ClueRule, TopBar } from "./GameParts";
import type { GameService } from "./gameService";
import { NameTeam } from "./NameTeam";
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
        <h1>You're on {teamName(room, me.team)}</h1>
      </div>
      {/* The key clears the form when the teams change. */}
      <NameTeam key={battingOrder(room.players, me.team).join()} service={service} room={room} />
      <p>Picked at random. The numbers are the order for giving clues, all game.</p>
      <div className="teams">
        <TeamList service={service} room={room} team="A" />
        <TeamList service={service} room={room} team="B" />
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="button" disabled={busy} onClick={() => void send(() => service.shuffleTeams())}>
        Shuffle teams
      </button>
      <p>{teamName(room, first.team)} goes first.</p>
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
      <h2>{teamName(room, team)}</h2>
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
