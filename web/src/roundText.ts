import type { Round, RoundType } from "@misnomers/shared";

interface RoundText {
  name: string;
  /** Shown between rounds. */
  intro: string;
  /** Shown during turns. */
  clueRule: string;
}

const ROUND_TEXT: Record<RoundType, RoundText> = {
  say_anything: {
    name: "Say anything",
    intro: "Use any words, sounds and gestures, except the title.",
    clueRule: "Just not the title. Reading the description out loud is fine.",
  },
  one_word: {
    name: "One word",
    intro: "Say one word. You can repeat it. No sounds or gestures.",
    clueRule: "Say one word. You can repeat it. The description is just for you.",
  },
  charades: {
    name: "Charades",
    intro: "Act it out. Sound effects are fine, but no speaking.",
    clueRule: "Act it out. Sound effects are fine, but no speaking. The description is just for you.",
  },
};

/** Custom rounds have one rule, for everywhere. */
export function roundText(round: Round): RoundText {
  return typeof round === "string" ? ROUND_TEXT[round] : { name: round.name, intro: round.rule, clueRule: round.rule };
}
