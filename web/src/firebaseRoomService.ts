import { type JoinResult, type Room, type WordEntry, withPlayers } from "@misnomers/shared";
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
  const callSubmitWords = httpsCallable<{ code: string; words: WordEntry[] }, SubmitResult>(functions, "submitWords");
  const roomRef = (code: string) => ref(database, `games/${code}/room`);

  return {
    playerId: user.uid,
    createRoom: async () => (await callCreateRoom()).data,
    roomExists: async (code) => (await get(roomRef(code))).exists(),
    joinRoom: async (code, name) => (await callJoinRoom({ code, name })).data,
    submitWords: async (code, words) => (await callSubmitWords({ code, words })).data,
    myWords: async (code) => (await get(ref(database, `games/${code}/myWords/${user.uid}`))).val() ?? [],
    watchRoom: (code, onChange) =>
      onValue(roomRef(code), (snapshot) => {
        const room: Room | null = snapshot.val();
        if (room) onChange(withPlayers(room));
      }),
  };
}
