import type { PlayerId } from "@misnomers/shared";

/** "1 person", "2 people" or "2 more people". */
export function people(count: number, before = "") {
  return `${count} ${before}${count === 1 ? "person" : "people"}`;
}

/** Your own name gets "You" in front, so you find yourself and still know which name you picked. */
export function shownName(id: PlayerId, name: string, myId: PlayerId) {
  return id === myId ? `You (${name})` : name;
}
