import { type JoinResult, type GameRoom, type Room, type Card, type PlayerId, withPlayers } from "@misnomers/shared";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously } from "firebase/auth";
import { connectDatabaseEmulator, get, getDatabase, onValue, ref } from "firebase/database";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import type { RoomService, SubmitResult } from "./roomService";

// Emulator only for now. "demo-" projects can't touch real Firebase data.
const CONFIG = {
  apiKey: "demo",
  projectId: "demo-misnomers",
  databaseURL: "https://demo-misnomers-default-rtdb.firebaseio.com",
};

/** Signs in anonymously and talks to the emulators on the given host. */
export async function connectToFirebase(host: string, appName?: string): Promise<RoomService> {
  const app = initializeApp(CONFIG, appName);
  const auth = getAuth(app);
  const database = getDatabase(app);
  const functions = getFunctions(app);
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectDatabaseEmulator(database, host, 9000);
  connectFunctionsEmulator(functions, host, 5001);

  const { user } = await signInAnonymously(auth);
  const callCreateRoom = httpsCallable<void, string>(functions, "createRoom");
  const callJoinRoom = httpsCallable<{ code: string; name: string }, JoinResult>(functions, "joinRoom");
  const callSubmitCards = httpsCallable<{ code: string; cards: Card[] }, SubmitResult>(functions, "submitCards");
  const roomRef = (code: string) => ref(database, `games/${code}/room`);

  /** Sends a tap. Its answer is ignored: the watched room shows what happened. */
  async function tap(name: string, data: { code: string; step?: number; missingId?: PlayerId }) {
    await httpsCallable(functions, name)(data);
  }

  // How far this phone's clock is from the server's. Firebase keeps it up to date.
  let clockOffset = 0;
  onValue(ref(database, ".info/serverTimeOffset"), (snapshot) => {
    clockOffset = snapshot.val() ?? 0;
  });

  function watchRoom<R extends Room | GameRoom>(code: string, onChange: (room: R) => void) {
    return onValue(roomRef(code), (snapshot) => {
      const room: R | null = snapshot.val();
      if (room) onChange(withPlayers(room));
    });
  }

  return {
    playerId: user.uid,
    createRoom: async () => (await callCreateRoom()).data,
    findRoom: async (code) => {
      const room: Room | GameRoom | null = (await get(roomRef(code))).val();
      return room && withPlayers(room);
    },
    joinRoom: async (code, name) => (await callJoinRoom({ code, name })).data,
    submitCards: async (code, cards) => (await callSubmitCards({ code, cards })).data,
    myCards: async (code) => (await get(ref(database, `games/${code}/myCards/${user.uid}`))).val() ?? [],
    watchRoom,
    startGame: (code) => tap("startGame", { code }),
    openGame: (code) => ({
      playerId: user.uid,
      serverNow: () => Date.now() + clockOffset,
      watchGame: (onChange) => watchRoom(code, onChange),
      watchCurrentCard: (onChange) =>
        onValue(
          ref(database, `games/${code}/currentCard`),
          (snapshot) => onChange(snapshot.val()),
          () => onChange(null), // The turn ended, so this phone may no longer read it.
        ),
      startTurn: () => tap("startTurn", { code }),
      gotIt: (step) => tap("gotIt", { code, step }),
      skipCard: (step) => tap("skipCard", { code, step }),
      endTurn: () => tap("endTurn", { code }),
      skipPlayer: (missingId) => tap("skipPlayer", { code, missingId }),
    }),
  };
}
