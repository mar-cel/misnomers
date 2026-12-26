import { shuffle, type Random, type Team } from "./game";

/** Animals whose names are misnomers. Each has an icon in the web app. */
export const ANIMAL_NAMES = {
  jellyfish: "Jellyfish", // not fish
  starfish: "Starfish", // not fish
  seahorse: "Seahorses", // fish
  cuttlefish: "Cuttlefish", // related to squid
  sea_lion: "Sea Lions", // seals' cousins, not lions
  killer_whale: "Killer Whales", // dolphins
  electric_eel: "Electric Eels", // knifefish
  mantis_shrimp: "Mantis Shrimp", // neither mantises nor shrimp
  king_crab: "King Crabs", // not true crabs
  mountain_chicken: "Mountain Chickens", // frogs
  horned_toad: "Horned Toads", // lizards
  king_cobra: "King Cobras", // not true cobras
  flying_fox: "Flying Foxes", // bats
  koala_bear: "Koala Bears", // not bears
  buffalo: "Buffaloes", // the American ones are bison
  mountain_goat: "Mountain Goats", // not true goats
  bald_eagle: "Bald Eagles", // not bald
  ladybug: "Ladybugs", // beetles, not true bugs
  firefly: "Fireflies", // beetles
  dragonfly: "Dragonflies", // neither dragons nor flies
} as const;

export type Animal = keyof typeof ANIMAL_NAMES;

export const ANIMALS = Object.keys(ANIMAL_NAMES) as Animal[];

export function isAnimal(value: unknown): value is Animal {
  return ANIMALS.includes(value as Animal);
}

/** A different animal for each team, whose name and icon they start with. */
export function pickAnimals(random: Random): { teamNames: Record<Team, string>; teamAnimals: Record<Team, Animal> } {
  const [A, B] = shuffle(ANIMALS, random) as [Animal, Animal];
  return { teamNames: { A: ANIMAL_NAMES[A], B: ANIMAL_NAMES[B] }, teamAnimals: { A, B } };
}
