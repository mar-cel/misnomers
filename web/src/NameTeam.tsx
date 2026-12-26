import {
  checkTeamName, type GameRoom, MAX_TEAM_NAME_LENGTH, NAMING_MS, type PlayerId, type Team, teamName, teamNamer, type TeamNameError,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TeamIcon } from "./GameParts";
import type { GameService } from "./gameService";
import { TextField } from "./TextField";
import { useTap } from "./useTap";

const ERROR_TEXT: Record<TeamNameError, string> = {
  name_required: "Type a name first.",
  name_too_long: `Keep it to ${MAX_TEAM_NAME_LENGTH} characters.`,
  name_taken: "The other team has that name.",
};

interface Props {
  service: GameService;
  room: GameRoom;
}

/** Your team's label: an icon and the name, or a sentence if there's a prefix. Tap it to name the team, unless a teammate is already typing. */
export function NameTeam({ service, room, prefix }: Props & { prefix?: string }) {
  const { team } = room.players[service.playerId]!;
  const namer = useNamer(service, room, team);
  const { busy, send } = useTap();
  const naming = room.naming?.[team];
  const isMine = naming?.playerId === service.playerId; // also once time is up, until someone takes over
  const takenBy = namer && namer !== service.playerId ? room.players[namer]!.name : undefined;
  const name = teamName(room, team);

  return (
    <>
      <button
        type="button"
        className={prefix ? "team-label" : "team-label my-team"}
        data-team={team}
        disabled={busy || takenBy !== undefined}
        onClick={() => void send(() => service.editTeamName(true))}
      >
        {!prefix && !takenBy && <TeamIcon />}
        <span>{prefix ? `${prefix} ${name}` : takenBy ? `${takenBy} is typing` : name}</span>
        {!takenBy && <span aria-hidden="true"> ✎</span>}
      </button>
      {/* The room says who is typing, so a refresh opens this again. The key restarts it on a new tap. */}
      {isMine && <NameDialog key={naming.since} service={service} room={room} team={team} />}
    </>
  );
}

/** Says what tapping the label does, or who got there first. */
export function NamingStatus({ service, room }: Props) {
  const { team } = room.players[service.playerId]!;
  const namer = useNamer(service, room, team);
  if (namer && namer !== service.playerId) return <p>{room.players[namer]!.name} is naming your team</p>;
  return <p>Tap to {room.teamNames?.[team] ? "change the name" : "name your team"}</p>;
}

/** Draws again when the time to type runs out, because the room itself doesn't change then. */
function useNamer(service: GameService, room: GameRoom, team: Team): PlayerId | null {
  const [, redraw] = useState(0);
  const since = room.naming?.[team]?.since;
  useEffect(() => {
    if (!since) return;
    const timer = setTimeout(() => redraw((n) => n + 1), since + NAMING_MS - service.serverNow());
    return () => clearTimeout(timer);
  }, [service, since]);
  return teamNamer(room, team, service.serverNow());
}

function NameDialog({ service, room, team }: Props & { team: Team }) {
  const [name, setName] = useState(room.teamNames?.[team] ?? "");
  const [nameError, setNameError] = useState<TeamNameError>();
  const { busy, error, send } = useTap();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialog.current?.showModal(), []);

  function save(event: FormEvent) {
    event.preventDefault();
    const problem = checkTeamName(room, team, name);
    setNameError(problem ?? undefined);
    if (!problem) void send(() => service.nameTeam(name));
  }

  const cancel = () => void send(() => service.editTeamName(false));
  // Outside the top bar, so its styles don't apply.
  return createPortal(
    <dialog ref={dialog} aria-labelledby={titleId} onClose={cancel}>
      <h1 id={titleId}>Name your team</h1>
      <form onSubmit={save}>
        <TextField
          label="Team name"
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
        <div className="buttons">
          <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
          <button className="primary" disabled={busy}>Save</button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
