import { FirebaseError } from "firebase/app";

const RETRY_MS = 500;

/**
 * Sends a tap once more if it got no answer, which Firebase calls "internal".
 * Safe even if the first one arrived: the rules treat the second like a double tap.
 */
export async function retryTap(send: () => Promise<unknown>): Promise<void> {
  try {
    await send();
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== "functions/internal") throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    await send();
  }
}
