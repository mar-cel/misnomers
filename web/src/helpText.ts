import { MIN_PLAYERS } from "@misnomers/shared";

export type HelpScreen =
  | "start" | "create" | "name" | "cards" | "lobby" | "settings" | "wait_to_join"
  | "teams" | "clue_giver" | "guessing" | "between_turns" | "between_rounds" | "results";

/** Always visible at the top of Help, the same on every screen. */
export const HELP_INTRO = [
  "Everyone writes cards. Then take turns giving clues while your team guesses as many cards as it can before time runs out.",
  "Every round uses the same cards, with a new rule for clues.",
];

/** Added to "Writing cards" when this game uses AI. */
export const AI_CARDS_HELP = "Leave the description blank and AI tries to write one. Tap the sparkles and it writes the whole card, up to 3 times per game.";

export const CARDS_TOPIC = "Writing cards";

export const HELP_TOPICS: { title: string; text: string[] }[] = [
  {
    title: "Rounds",
    text: [
      "Say anything: any clue except the title.",
      "One word: say one word. No gestures or sounds. You can repeat the word, but can't change it.",
      "Charades: act it out. You can make sounds, but can't say words.",
      "A round ends when every card is guessed. Your group can change the rounds in Settings.",
    ],
  },
  {
    title: "Turns",
    text: [
      "You can skip cards, or undo a mistaken press.",
      "Your phone beeps when time is up.",
    ],
  },
  {
    title: "Points and vetoes",
    text: [
      "Each guessed card is 1 point. The team with the most points after the last round wins.",
      "Clue broke the rule? Tap the thumbs down. Everyone votes after the turn, and a tie keeps the point.",
      "Skipped a card your team did guess? Tap its thumbs up after your turn to ask for the point.",
    ],
  },
  {
    title: CARDS_TOPIC,
    text: [
      "Pick people, places, things or inside jokes that most of the group knows.",
      "Add a description for anyone who doesn't.",
    ],
  },
  {
    title: "Lobby",
    text: [
      `You need at least ${MIN_PLAYERS} people. Once ${MIN_PLAYERS} are done writing, you can start without the rest.`,
      "Friends can still ask to join after the game starts.",
      "Someone locked out? Remove them, and they can join again with the same name.",
    ],
  },
];
