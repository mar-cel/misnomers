import { MIN_PLAYERS } from "@misnomers/shared";

export type HelpScreen =
  | "start" | "create" | "name" | "cards" | "lobby" | "settings" | "wait_to_join"
  | "teams" | "clue_giver" | "guessing" | "between_turns" | "between_rounds" | "results";

/** The first lines of the panel, about the screen behind it. */
export const SCREEN_HELP: Record<HelpScreen, string[]> = {
  start: [
    "One person creates a game and tells everyone the 4-letter code.",
    "Everyone else types that code on their own phone and taps Join game.",
  ],
  create: [
    "Your guess sets how many cards each person writes and how long turns are.",
    "Any number of people can still join, and anyone can change the settings later.",
  ],
  name: ["Use a name your friends will recognise. Two people can't have the same one.", "If the game has started, you can ask to join it. One person in the game has to accept."],
  wait_to_join: [
    "Everyone in the game sees your name, except the person giving clues. One of them has to accept.",
    "You'll be on the smaller team and give clues after your teammates. You don't write any cards until they play again.",
    "If everyone says no, you can join when they play again.",
  ],
  cards: [
    "Each card is something for people to guess: a person, a place, a thing or an inside joke.",
    "The description helps a clue giver who doesn't know what your card means.",
    "Only you can see your cards until the game starts.",
    "Everyone's cards go into one deck, and the whole group plays with it.",
    "Each card is saved right away. You can edit or delete it until the game starts. Extra cards aren't played.",
    "If someone else already wrote the same card, you'll be asked to change yours.",
    "Not enough cards, or too many? Anyone can tap the gray line in the lobby to pick another number.",
  ],
  lobby: [
    "People can join with the code. Once the game has started, they have to ask, and one of you has to accept.",
    "A check means that person is done, and a clock means they're still writing. Tap the pencil to edit your own cards.",
    `Once everyone here is done and there are at least ${MIN_PLAYERS} people, anyone can start the game.`,
    `Someone never finishes? Once ${MIN_PLAYERS} people are done, any of them can start without the others.`,
    "The gray line shows the cards each person writes, the turn length and the number of rounds. Anyone can tap it to change the settings.",
    "Tap × next to your own name to leave.",
    "If someone can't get back in, tap × next to their name. Then they can join again with the same name.",
  ],
  settings: [
    "Cards per person: more cards make a longer game.",
    "Turn length: how long each clue giver gets.",
    "Rounds: each one uses the same cards with a different clue rule. You can reorder, repeat or remove them, or add your own with Custom.",
    "Advanced: extras most groups can leave alone.",
  ],
  teams: [
    "Teams are picked at random for the first game, and stay the same when you play again. The arrow shows who gives clues first, and the names are in order.",
    "Not happy with them? Anyone can tap the crossed arrows at the top to shuffle the teams, until the first turn starts.",
    "Tap your team's name to change the name or icon, here or later in the game. One person per team can type at a time.",
    "Teams take turns, and the order stays the same all game.",
    "Someone wants to join later? Tap the logo at the top of any game screen to show the QR code."
  ],
  clue_giver: [
    "Get your team to guess the card, following the clue rule.",
    "Tap ✓ (Got it) when they guess it. Skip, on the right, puts the card at the bottom of the deck.",
    "Tapped the wrong button? Undo, on the left, takes back your last tap. If it ended the round, you can fix it on the next screen.",
  ],
  guessing: [
    "Only the team with the open card guesses. The dot shows who's giving clues. Shout out as many guesses as you like.",
    "The other team waits, and can listen out for the clue rule being broken.",
    "If it was, tap the thumbs down next to the card. The turn goes on, and everyone votes after it.",
    "Your phone beeps when the turn is over, and Android phones vibrate too. An iPhone in silent mode doesn't beep.",
  ],
  between_turns: [
    "The next clue giver taps Start when their team is ready.",
    "The list shows the cards from the last turn. Until the next turn starts, anyone can veto a scored card with the thumbs down, and that clue giver can ask for the point of a skipped one with the thumbs up. Nobody else sees the skipped cards until then. The first card starts a timer, and each new one starts it again. Tap your thumb again to cancel it, as long as nobody else has voted on that card.",
    "Then everyone votes on that card with the thumbs. A tie, or a vote from only one person, changes nothing. The next turn waits until everyone has voted or time runs out. Without a vote, the next clue giver can start right away.",
    "If they've left, anyone else can skip them for this turn, or remove them from the game.",
  ],
  between_rounds: [
    "All the cards go back in the deck, and the clue rule changes.",
    "The ✓ line shows the cards a team guessed in the round that just ended. Tap it to see them all.",
    "You can still veto a card from the last turn. If it's voted out, the round goes on with that card.",
    "The team with fewer points starts. If it's tied, it's the team that didn't start the last round.",
  ],
  results: [
    "Each guessed card was worth 1 point. The points from every round are added up.",
    "Tap the names to see how many cards each person's team guessed while they gave the clues. The crown marks the most in each team.",
    "The ✓ line shows the cards a team guessed in the last round. Tap it to see them all.",
    "Play again keeps this group and the code. Everyone writes new cards. The teams stay the same, and you can shuffle them before the first turn. New people can join with the code, on the smaller team.",
    "Leave room takes only you out. If the others play again, you can join them with the code.",
  ],
};

/** Added on the card screen when this game uses AI. */
export const AI_CARDS_HELP =
  "If you leave a description blank, AI writes one when it can, and you can edit it. On an empty card, the sparkles have AI write the whole card, up to 3 times per game. It also notices when two people wrote the same card in other words.";

export const HELP_TOPICS: { title: string; text: string[] }[] = [
  {
    title: "How the game works",
    text: [
      "Everyone writes a few cards. Two teams then take turns: one person gives clues, and their team guesses as many cards as they can before time runs out.",
      "Every round uses the same cards, so remember what you hear.",
    ],
  },
  {
    title: "The rounds",
    text: [
      "Say anything: use any clue except the title. Reading the description out loud is fine.",
      "One word: say a single word. You can repeat it.",
      "Charades: act it out. Sound effects are fine, but no speaking.",
      "A round ends when every card has been guessed. Your group may have changed the rounds in Settings.",
    ],
  },
  {
    title: "Turns and skips",
    text: [
      "A turn ends when time runs out or the last card is guessed.",
      "Skipping is free. The card goes to the bottom of the deck, so it comes back later. You can't skip the last card.",
      "Your group may have set a limit on skips. If so, the clue giver sees how many are left.",
      "If time runs out, the card you were on goes back too.",
    ],
  },
  {
    title: "Scoring",
    text: [
      "Each guessed card is 1 point for the clue giver's team. The most points after the last round wins.",
      "If someone breaks the clue rule, anyone can veto the card, though the clue giver has to wait until the turn is over. Then everyone votes on it.",
      "If more people vote against the card than for it, the team loses the point and the card goes back in the deck. A tie keeps the point, and so does a veto that nobody else votes on.",
    ],
  },
  {
    title: "Writing good cards",
    text: [
      "Pick things most of the group can guess, such as famous people, places, films or shared memories.",
      "Think about acting it out: it has to work in Charades too.",
      "Add a description if someone might not know it.",
    ],
  },
];
