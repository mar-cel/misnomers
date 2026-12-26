import { checkTeamName, type GameRoom, MAX_TEAM_NAME_LENGTH, teamName, teamNamer, type TeamNameError } from "@misnomers/shared";
import { type FormEvent, useState } from "react";
import type { GameService } from "./gameService";
import { TextField } from "./TextField";
import { useTap } from "./useTap";

const ERROR_TEXT: Record<TeamNameError, string> = {
  name_required: "Type a name first.",
  name_too_long: `Keep it to ${MAX_TEAM_NAME_LENGTH} characters.`,
  name_taken: "The other team has that name.",
};

/** A form for the one person who names the team. Everyone else on it sees who that is. */
export function NameTeam({ service, room }: { service: GameService; room: GameRoom }) {
  const { team } = room.players[service.playerId]!;
  const namer = teamNamer(room, team);
  const saved = room.teamNames?.[team] ?? "";
  const [name, setName] = useState(saved);
  const [nameError, setNameError] = useState<TeamNameError>();
  const { busy, error, send } = useTap();

  if (namer !== service.playerId) {
    return saved ? null : <p>{room.players[namer]!.name} can name your team.</p>;
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const problem = checkTeamName(room, team, name);
    setNameError(problem ?? undefined);
    if (!problem) void send(() => service.nameTeam(name));
  }

  return (
    <form className="card" onSubmit={save}>
      <TextField
        label="You name your team"
        placeholder={teamName(room, team)}
        maxLength={MAX_TEAM_NAME_LENGTH}
        value={name}
        error={nameError && ERROR_TEXT[nameError]}
        onChange={(text) => {
          setName(text);
          setNameError(undefined);
        }}
      />
      {error && <p role="alert" className="error">{error}</p>}
      <button disabled={busy || (saved !== "" && name.trim() === saved)}>{saved ? "Change name" : "Save name"}</button>
    </form>
  );
}
