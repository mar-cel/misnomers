import type { GameSettings } from "@misnomers/shared";

export function settingsText({ cardsPerPlayer, turnSeconds, rounds }: GameSettings): string {
  return `${cardsPerPlayer} cards each, ${turnSeconds}-second turns, ${rounds.length} ${rounds.length === 1 ? "round" : "rounds"}`;
}
