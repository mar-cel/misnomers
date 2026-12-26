import type { Card } from "./game";

/** The same card if only capitals, accents or extra spaces differ. */
export function isSameTitle(a: string, b: string): boolean {
  return plain(a) === plain(b);
}

/** Which of these cards repeat someone else's card, or an earlier one in the same list. */
export function findDuplicates(cards: Card[], otherCards: Card[]): number[] {
  const seen = new Set(otherCards.map(({ title }) => plain(title)));
  return cards.flatMap(({ title }, i) => {
    if (seen.has(plain(title))) return [i];
    seen.add(plain(title));
    return [];
  });
}

function plain(title: string): string {
  return title
    .normalize("NFKD") // splits é into e and its accent
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
