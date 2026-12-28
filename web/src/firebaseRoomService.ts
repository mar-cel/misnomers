import { AI_ON, type GameRoom, isInRoom, type JoinAnswer, type Room, type Card, type SaveCardResult, withPlayers, type WrittenCard } from "@misnomers/shared";
import { type FirebaseApp, type FirebaseOptions, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { connectAuthEmulator, getAuth, onAuthStateChanged, signInAnonymously, updateCurrentUser } from "firebase/auth";
import { type DataSnapshot, connectDatabaseEmulator, get, getDatabase, onValue, ref } from "firebase/database";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { retryTap } from "./retryTap";
import type { RoomService, SubmitResult } from "./roomService";
import { findSeat, newSeatKey, saveSeat } from "./seat";

// "demo-" projects can't touch real Firebase data.
const EMULATOR_CONFIG = {
  apiKey: "demo",
  projectId: "demo-misnomers",
  databaseURL: "https://demo-misnomers-default-rtdb.firebaseio.com",
};

/** From the Google Cloud console. Public, because every phone gets it. Without it, App Check is off. */
const RECAPTCHA_KEY = "";

/**
 * Like a debug and a release build: `npm run dev` uses the emulators on the computer that
 * serves the page, and the built app uses the real project. Each appName is its own sign-in.
 */
export function connect(appName?: string): Promise<RoomService> {
  return import.meta.env.DEV
    ? connectToEmulators(location.hostname, appName)
    : connectToFirebase(appName);
}

/** For the live site. Firebase Hosting serves the project's settings, so the repo doesn't hold them. */
async function connectToFirebase(appName?: string): Promise<RoomService> {
  const response = await fetch("/__/firebase/init.json");
  if (!response.ok) throw new Error(`No Firebase settings: ${response.status}`);
  const config: FirebaseOptions = await response.json();
  return signIn(initializeApp(config, appName), RECAPTCHA_KEY);
}

/** For local play and tests. Talks to the emulators on the given host. */
export function connectToEmulators(host: string, appName?: string): Promise<RoomService> {
  const app = initializeApp(EMULATOR_CONFIG, appName);
  connectAuthEmulator(getAuth(app), `http://${host}:9099`, { disableWarnings: true });
  connectDatabaseEmulator(getDatabase(app), host, 9000);
  connectFunctionsEmulator(getFunctions(app), host, 5001);
  return signIn(app);
}

const RETRY_MS = 1000;

/** Signs in anonymously and returns the service for this player. */
async function signIn(app: FirebaseApp, recaptchaKey?: string): Promise<RoomService> {
  const auth = getAuth(app);
  const { user } = await signInAnonymously(auth);

  // Like Play Integrity: shows our server that a request comes from our site, not a script.
  // After the sign-in, so nobody waits for reCAPTCHA to see the first screen.
  if (recaptchaKey) {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(recaptchaKey), isTokenAutoRefreshEnabled: true });
  }
  const database = getDatabase(app);
  const functions = getFunctions(app);

  // A browser can drop the saved sign-in while the page is open. An iPhone did, in a real game.
  // This page still has it, so put it back. Signing in again would make them a new player.
  onAuthStateChanged(auth, (current) => {
    if (!current) void updateCurrentUser(auth, user).catch(console.error);
  });

  // Debug players have named apps and share one browser, so they mustn't take each other's place.
  const isOwnPhone = app.name === "[DEFAULT]";

  const callCreateRoom = httpsCallable<{ groupSize: number; maxTitleLength?: number }, string>(functions, "createRoom");
  const callJoinRoom = httpsCallable<{ code: string; name: string; seatKey: string; ask: boolean }, JoinAnswer>(functions, "joinRoom");
  const callTakeSeatBack = httpsCallable<{ code: string; seatKey: string }, void>(functions, "takeSeatBack");
  const callSubmitCards = httpsCallable<{ code: string; cards: Card[] }, SubmitResult>(functions, "submitCards");
  const callSaveCard = httpsCallable<{ code: string; card: Card; oldTitle?: string }, SaveCardResult>(functions, "saveCard");
  const callSuggestDescription = httpsCallable<{ code: string; title: string }, string | null>(
    functions,
    "suggestDescription",
    { timeout: 10_000 },
  );
  const callWriteCard = httpsCallable<{ code: string }, WrittenCard | null>(functions, "writeCard", { timeout: 15_000 });
  const roomRef = (code: string) => ref(database, `games/${code}/room`);

  async function readRoom(code: string): Promise<Room | GameRoom | null> {
    const room: Room | GameRoom | null = (await get(roomRef(code))).val();
    return room && withPlayers(room);
  }

  /** Sends a tap. Its answer is ignored: the watched room shows what happened. */
  async function tap(name: string, data: { code: string; [field: string]: unknown }) {
    await retryTap(() => httpsCallable(functions, name)(data));
  }

  // How far this phone's clock is from the server's. Firebase keeps it up to date.
  let clockOffset = 0;
  onValue(ref(database, ".info/serverTimeOffset"), (snapshot) => {
    clockOffset = snapshot.val() ?? 0;
  });

  /** Keeps watching, even after the database stops it because the sign-in was gone for a moment. */
  function watch(path: string, onChange: (snapshot: DataSnapshot) => void, onStopped?: () => void) {
    let retry: ReturnType<typeof setTimeout>;
    let stop: () => void;
    const listen = () => {
      stop = onValue(ref(database, path), onChange, () => {
        onStopped?.();
        retry = setTimeout(listen, RETRY_MS);
      });
    };
    listen();
    return () => {
      clearTimeout(retry);
      stop();
    };
  }

  function watchRoom<R extends Room | GameRoom>(code: string, onChange: (room: R) => void, onClosed?: () => void) {
    return watch(`games/${code}/room`, (snapshot) => {
      const room: R | null = snapshot.val();
      if (room) onChange(withPlayers(room));
      else onClosed?.();
    });
  }

  return {
    playerId: user.uid,
    hasAi: AI_ON,
    createRoom: async (groupSize, maxTitleLength) => (await callCreateRoom({ groupSize, ...(maxTitleLength && { maxTitleLength }) })).data,
    findRoom: async (code) => {
      const room = await readRoom(code);
      if (!room || isInRoom(room, user.uid)) return room;
      const seatKey = isOwnPhone ? findSeat(code) : undefined;
      if (!seatKey) return room;
      await callTakeSeatBack({ code, seatKey });
      return readRoom(code); // Read again even if it said no, because another tab may have just done it.
    },
    joinRoom: async (code, name, ask = false) => {
      const seatKey = newSeatKey();
      const { data } = await callJoinRoom({ code, name, seatKey, ask });
      if (data.ok && isOwnPhone) saveSeat(code, seatKey);
      return data;
    },
    cancelRequest: (code) => tap("cancelRequest", { code }),
    saveCard: async (code, card, oldTitle) => (await callSaveCard({ code, card, ...(oldTitle !== undefined && { oldTitle }) })).data,
    submitCards: async (code, cards) => (await callSubmitCards({ code, cards })).data,
    suggestDescription: async (code, title) => (await callSuggestDescription({ code, title })).data,
    writeCard: async (code) => (await callWriteCard({ code })).data,
    myCards: async (code) => (await get(ref(database, `games/${code}/myCards/${user.uid}`))).val() ?? [],
    watchRoom,
    deleteCards: (code, titles) => tap("deleteCards", { code, titles }),
    changeSettings: (code, change) => tap("changeSettings", { code, change }),
    removePlayer: (code, removedId) => tap("removePlayer", { code, removedId }),
    startGame: (code, options) => tap("startGame", { code, ...options }),
    openGame: (code) => ({
      playerId: user.uid,
      serverNow: () => Date.now() + clockOffset,
      watchGame: (onChange) => watchRoom(code, onChange),
      watchCurrentCard: (onChange) =>
        watch(
          `games/${code}/currentCard`,
          (snapshot) => onChange(snapshot.val()),
          () => onChange(null), // The turn ended, so this phone may no longer read it.
        ),
      watchMissedCards: (onChange) =>
        watch(
          `games/${code}/recap`,
          (snapshot) => onChange(snapshot.val()?.cards ?? []),
          () => onChange([]), // The next turn started.
        ),
      startTurn: () => tap("startTurn", { code }),
      gotIt: (step) => tap("gotIt", { code, step }),
      skipCard: (step) => tap("skipCard", { code, step }),
      undoTap: (step) => tap("undoTap", { code, step }),
      claimCard: (cardId) => tap("setScored", { code, cardId }),
      vetoCard: (cardId) => tap("vetoCard", { code, cardId }),
      cancelVeto: (cardId) => tap("cancelVeto", { code, cardId }),
      castVote: (cardId, vote) => tap("castVote", { code, cardId, vote }),
      endVote: () => tap("endVote", { code }),
      endTurn: () => tap("endTurn", { code }),
      shuffleTeams: () => tap("shuffleTeams", { code }),
      editTeamName: (editing) => tap("editTeamName", { code, editing }),
      nameTeam: (name, animal) => tap("nameTeam", { code, name, animal }),
      skipPlayer: (missingId) => tap("skipPlayer", { code, missingId }),
      removePlayer: (removedId) => tap("removePlayer", { code, removedId }),
      answerRequest: (requesterId, accept) => tap("answerRequest", { code, requesterId, accept }),
      playAgain: () => tap("playAgain", { code }),
    }),
  };
}
