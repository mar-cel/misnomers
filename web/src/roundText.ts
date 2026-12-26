import type { RoundType } from "@misnomers/shared";

interface RoundText {
  name: string;
  /** Shown between rounds. */
  intro: string;
  /** Shown during turns. */
  clueRule: string;
}

export const ROUND_TEXT: Record<RoundType, RoundText> = {
  say_anything: {
    name: "Say anything",
    intro: "Use any words, sounds and gestures, except the word(s) in bold.",
    clueRule: "Say anything except the word(s) in bold. Reading the description out loud is fine.",
  },
  one_word: {
    name: "One word",
    intro: "Say one word as your clue. You can repeat it. No other words, sounds or gestures.",
    clueRule: "Say one word. You can repeat it. The description is just for you.",
  },
  charades: {
    name: "Charades",
    intro: "Act it out. Sound effects are fine, but no speaking.",
    clueRule: "Act it out. Sound effects are fine, but no speaking. The description is just for you.",
  },
};
