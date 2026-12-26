import { type Card, CARDS_PER_PLAYER } from "@misnomers/shared";

export const FAKE_NAMES = [
  "Ana", "Ben", "Cleo", "Dev", "Ema", "Fay", "Gus", "Hana", "Ivan", "Jo",
  "Kai", "Lena", "Milo", "Nia", "Omar", "Pia", "Quinn", "Rosa", "Sam", "Tess",
];

const SAMPLES: Card[] = [
  { title: "Hot yoga", description: "Like normal yoga, but you regret it sooner" },
  { title: "Grandma's casserole", description: "The one nobody finishes at Thanksgiving" },
  { title: "Karaoke night" },
  { title: "Airport sushi", description: "A decision you make once" },
  { title: "Losing your keys" },
  { title: "The moon landing", description: "One small step, many conspiracy theories" },
  { title: "Bigfoot" },
  { title: "A very long meeting that really should have been one email" },
  { title: "Sourdough starter", description: "A pet you feed flour" },
  { title: "Parallel parking" },
  { title: "Dracula", description: "Sleeps in, hates garlic" },
  { title: "Jazz hands" },
];

/** Different cards for each player. After the samples run out, they get a number. */
export function sampleCards(playerIndex: number): Card[] {
  return Array.from({ length: CARDS_PER_PLAYER }, (_, i) => {
    const n = playerIndex * CARDS_PER_PLAYER + i;
    const card = SAMPLES[n % SAMPLES.length]!;
    const copy = Math.floor(n / SAMPLES.length) + 1;
    return copy === 1 ? card : { ...card, title: `${card.title} ${copy}` };
  });
}
