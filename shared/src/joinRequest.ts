import { battingOrder, type Game, type GameError, type GamePlayer, type GameRoom, leader, otherTeam, type Random, type Team } from "./game";
import { numberPlayer, recordEvent } from "./history";
import { checkName, type JoinError, type PlayerId, type Room } from "./room";
import { isVoting } from "./veto";

/** How long someone waits to ask again after everyone said no. */
export const DENIED_MS = 5 * 60 * 1000;

/** Someone who wants to join a game that has already started. */
export interface JoinRequest {
  name: string;
  askedAt: number; // server time in ms
  declinedBy?: Record<PlayerId, true>; // it's hidden on their phones
  accepted?: true; // joins once the turn and any vote are over
  deniedUntil?: number; // set once everyone declined
}

export type JoinRequests = Record<PlayerId, JoinRequest>;

export type RequestResult = { ok: true; game: Game } | { ok: false; error: JoinError };
export type AnswerResult = { ok: true; game: Game } | { ok: false; error: GameError };

/** Playing, or waiting to be let in. */
export function isInRoom(room: Room | GameRoom, playerId: PlayerId): boolean {
  return playerId in room.players || ("requests" in room && playerId in (room.requests ?? {}));
}

/** Still needs an answer. */
const isOpen = ({ accepted, deniedUntil }: JoinRequest) => !accepted && deniedUntil === undefined;

export function requestToJoin(game: Game, playerId: PlayerId, rawName: string, now: number): RequestResult {
  const { room } = game;
  const requests = room.requests ?? {};
  const mine = requests[playerId];
  if (room.players[playerId]) return { ok: true, game };
  if (mine && now < (mine.deniedUntil ?? 0)) return { ok: false, error: "asked_too_soon" };
  // Sending it twice doesn't clear the answers so far.
  if (mine && mine.deniedUntil === undefined) return { ok: true, game };

  const name = rawName.trim();
  const waiting = Object.entries(requests).filter(([, request]) => request.deniedUntil === undefined);
  const error = checkName({ ...room.players, ...Object.fromEntries(waiting) }, playerId, name);
  if (error) return { ok: false, error };
  return { ok: true, game: withRequests(game, { ...requests, [playerId]: { name, askedAt: now } }) };
}

/** One yes is enough. A no only hides the request for this player, until everyone has said no. */
export function answerRequest(game: Game, playerId: PlayerId, requesterId: PlayerId, accept: boolean): AnswerResult {
  const requests = game.room.requests ?? {};
  if (!game.room.players[playerId]) return { ok: false, error: "not_in_game" };
  // Someone else was faster, or they canceled.
  if (!Object.hasOwn(requests, requesterId) || !isOpen(requests[requesterId]!)) return { ok: false, error: "stale_tap" };

  const request = requests[requesterId]!;
  const answered: JoinRequest = accept
    ? { ...request, accepted: true }
    : { ...request, declinedBy: { ...request.declinedBy, [playerId]: true } };
  return { ok: true, game: withRequests(game, { ...requests, [requesterId]: answered }) };
}

/** After everyone said no the request stays, so canceling doesn't skip the wait. */
export function cancelRequest(game: Game, playerId: PlayerId): AnswerResult {
  const { [playerId]: mine, ...requests } = game.room.requests ?? {};
  if (!mine || mine.deniedUntil !== undefined) return { ok: false, error: "stale_tap" };
  const { [playerId]: _key, ...seatKeys } = game.seatKeys ?? {};
  return { ok: true, game: withRequests({ ...game, seatKeys }, requests) };
}

/** The request this player should answer: the oldest one they haven't declined. */
export function requestToAnswer(room: GameRoom, playerId: PlayerId): { id: PlayerId; name: string } | undefined {
  const [first] = Object.entries(room.requests ?? {})
    .filter(([, request]) => isOpen(request) && !request.declinedBy?.[playerId])
    .sort(([, a], [, b]) => a.askedAt - b.askedAt);
  return first && { id: first[0], name: first[1].name };
}

/**
 * Lets accepted people in once no turn or vote is running, and closes requests that everyone declined.
 * Call after every change to a game, because any of them can end the wait.
 */
export function settleRequests(game: Game, now: number, random: Random): Game {
  if (!game.room.requests) return game;
  const closed = closeDeclined(game, now);
  const { screen, requests } = closed.room;
  if (screen === "turn" || screen === "results" || isVoting(closed.room)) return closed;
  const accepted = Object.entries(requests ?? {}).filter(([, request]) => request.accepted);
  return accepted.reduce((next, [id, { name }]) => addPlayer(next, id, name, now, random), closed);
}

function closeDeclined(game: Game, now: number): Game {
  const { players, requests } = game.room;
  const ids = Object.keys(players);
  const closed = Object.entries(requests ?? {}).map(([id, request]): [PlayerId, JoinRequest] => {
    const isDenied = isOpen(request) && ids.length > 0 && ids.every((playerId) => request.declinedBy?.[playerId]);
    return [id, isDenied ? { name: request.name, askedAt: request.askedAt, deniedUntil: now + DENIED_MS } : request];
  });
  return withRequests(game, Object.fromEntries(closed));
}

/** Last in their team's order, so nobody else's place changes. */
function addPlayer(game: Game, id: PlayerId, name: string, now: number, random: Random): Game {
  const { room } = game;
  const { [id]: _request, ...requests } = room.requests ?? {};
  const team = teamToJoin(room, random);
  const lastId = battingOrder(room.players, team).at(-1);
  const player: GamePlayer = { name, team, order: lastId ? room.players[lastId]!.order + 1 : 0 };
  const players = { ...room.players, [id]: player };
  const points = room.points && { ...room.points, [id]: room.points[id] ?? 0 }; // They may have been here before.
  const added = numberPlayer({ ...game, room: { ...room, players, ...(points && { points }) } }, id);
  return withRequests(recordEvent(added, added, { type: "add_player", player: id }, now), requests);
}

/** The smaller team, then the one that's behind, then a coin toss. */
function teamToJoin(room: GameRoom, random: Random): Team {
  const sizeA = battingOrder(room.players, "A").length;
  const sizeB = battingOrder(room.players, "B").length;
  if (sizeA !== sizeB) return sizeA < sizeB ? "A" : "B";
  const ahead = leader(room);
  if (ahead !== "tie") return otherTeam(ahead);
  return random() < 0.5 ? "A" : "B";
}

function withRequests(game: Game, requests: JoinRequests): Game {
  return { ...game, room: { ...game.room, requests: Object.keys(requests).length > 0 ? requests : null } };
}
