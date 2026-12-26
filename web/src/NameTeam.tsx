import {
  type Animal, ANIMAL_NAMES, ANIMALS, checkTeamName, type GameRoom, MAX_TEAM_NAME_LENGTH, NAMING_MS, otherTeam,
  type PlayerId, type Team, teamName, teamNamer, type TeamNameError,
} from "@misnomers/shared";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimalIcon, TeamIcon } from "./GameParts";
import type { GameService } from "./gameService";
import { PencilIcon } from "./Icons";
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

/** Your team's icon and name. Tap it to change them, unless a teammate is already typing. The pencil on the Teams screen says so. */
export function NameTeam({ service, room }: Props) {
  const { team } = room.players[service.playerId]!;
  const namer = useNamer(service, room, team);
  const { busy, send } = useTap();
  const naming = room.naming?.[team];
  const isMine = naming?.playerId === service.playerId; // also once time is up, until someone takes over
  const takenBy = namer && namer !== service.playerId ? room.players[namer]!.name : undefined;

  return (
    <>
      <button
        type="button"
        className="team-label"
        data-team={team}
        disabled={busy || takenBy !== undefined}
        onClick={() => void send(() => service.editTeamName(true))}
      >
        {!takenBy && <TeamIcon room={room} team={team} label="Your team" />}
        <span>{takenBy ? `${takenBy} is typing` : teamName(room, team)}</span>
        {!takenBy && room.screen === "teams" && <PencilIcon />}
      </button>
      {/* The room says who is typing, so a refresh opens this again. The key restarts it on a new tap. */}
      {isMine && <NameDialog key={naming.since} service={service} room={room} team={team} />}
    </>
  );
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
  const [animal, setAnimal] = useState(room.teamAnimals?.[team]);
  const [nameError, setNameError] = useState<TeamNameError>();
  const othersAnimal = room.teamAnimals?.[otherTeam(team)];
  const iconTaken = animal !== undefined && animal === othersAnimal; // the other team was faster
  const { busy, error, send } = useTap();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialog.current?.showModal(), []);

  function save(event: FormEvent) {
    event.preventDefault();
    const problem = checkTeamName(room, team, name);
    setNameError(problem ?? undefined);
    if (!problem && !iconTaken) void send(() => service.nameTeam(name, animal));
  }

  function pick(next: Animal) {
    // A name they typed themselves stays.
    if (animal && name === ANIMAL_NAMES[animal]) setName(ANIMAL_NAMES[next]);
    setAnimal(next);
  }

  const cancel = () => void send(() => service.editTeamName(false));
  // Outside the top bar, so its styles don't apply.
  return createPortal(
    <dialog ref={dialog} data-team={team} aria-labelledby={titleId} onClose={cancel}>
      <h1 id={titleId}>Name your team</h1>
      <form onSubmit={save}>
        <TextField
          label="Team name"
          placeholder={teamName(room, team)}
          maxLength={MAX_TEAM_NAME_LENGTH}
          value={name}
          onFocus={(event) => event.target.select()} // so typing replaces it
          error={nameError && ERROR_TEXT[nameError]}
          onChange={(text) => {
            setName(text);
            setNameError(undefined);
          }}
        />
        {animal && (
          <fieldset className="animals">
            <legend>Icon</legend>
            {ANIMALS.map((each) => (
              <label key={each}>
                <input
                  type="radio"
                  name="animal"
                  aria-label={ANIMAL_NAMES[each]}
                  checked={each === animal}
                  disabled={each === othersAnimal}
                  onChange={() => pick(each)}
                />
                <AnimalIcon animal={each} aria-hidden />
              </label>
            ))}
          </fieldset>
        )}
        {iconTaken && <p role="alert" className="error">The other team just took that icon.</p>}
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
