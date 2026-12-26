# Misnomers

A party game for friends in the same room, played on everyone's own phone. Players write the cards themselves, so every game is full of inside jokes. It's based on the classic party game Fishbowl, also called Salad Bowl.

**Status:** playable at [misnomers.app](https://misnomers.app), and still changing a lot.

## How it plays

Two teams guess the same cards in every round, but the clues get stricter:

1. **Say anything** except the title
2. **One word** per clue
3. **Charades**, no talking

Anyone can change the settings before the game starts: cards per person, turn length, rounds, skips and more. If someone breaks a clue rule, the group can vote the card out.

There's no app to install, no sign-up, no host and no player limit.

| Lobby | Write cards | Your turn | End of a turn | Results |
| --- | --- | --- | --- | --- |
| <img src="docs/screenshots/lobby.png" alt="Lobby" width="160"> | <img src="docs/screenshots/cards.png" alt="Write cards" width="160"> | <img src="docs/screenshots/turn.png" alt="Your turn" width="160"> | <img src="docs/screenshots/turn-end.png" alt="End of a turn" width="160"> | <img src="docs/screenshots/results.png" alt="Results" width="160"> |

## How it works

1. A phone sends a tap, such as "Got it", to a Cloud Function.
2. The function checks the tap, applies the game rule and saves the result.
3. Realtime Database pushes the new state to every phone.

Phones never change the game themselves. The server makes every decision, so two taps at once can't break the score, and the deck stays hidden from players.

## Tech

- **Web app:** React and TypeScript
- **Game rules:** plain TypeScript with automated tests
- **Backend:** Firebase Cloud Functions, Realtime Database, Anonymous Auth and Hosting
- **AI:** Claude Haiku writes missing card descriptions and spots cards that mean the same. It's called only from a Cloud Function, with a daily spending limit.
- **Game stats:** every tap is saved without names or card titles, in Realtime Database for now. Postgres is planned.

## Run it locally

Needs Node 24 and Java 25 (for the Firebase emulators). No Firebase account needed.

1. `npm install`
2. `npm run emulators` in one terminal
3. `npm run dev` in another, then open the Network address on two phones on the same Wi-Fi

To test alone, open `/debug.html`. It fills a game with fake players and lets you view the game as any of them. `/demo.html` shows the game screens on fake data, without the emulators.

`npm test` runs the fast tests. `npm run test:emulators` tests our functions and the database rules.

## Deploy

`npm run deploy` runs the checks, then puts the web app, functions and database rules online. It needs:

- `npx firebase login`, once
- the Blaze plan, because functions can't be deployed on the free one
- a Claude API key, saved with `npx firebase functions:secrets:set ANTHROPIC_API_KEY`

## Roadmap

- **M0 (done):** a full game works from start to finish, for testing
- **M1 (now):** real games with friends. AI-written descriptions were planned for later, but are already in.
- **M2:** polished and open to the public

## About this project

I'm an Android engineer building this to learn full-stack web development. I make the product and architecture decisions, and I build it with help from AI.
