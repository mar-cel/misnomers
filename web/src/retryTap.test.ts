import { FirebaseError } from "firebase/app";
import { expect, it, vi } from "vitest";
import { retryTap } from "./retryTap";

const noAnswer = new FirebaseError("functions/internal", "internal");

it("sends a tap again if it got no answer", async () => {
  const send = vi.fn().mockRejectedValueOnce(noAnswer).mockResolvedValue(undefined);
  await retryTap(send);
  expect(send).toHaveBeenCalledTimes(2);
});

it("gives up after the second time", async () => {
  const send = vi.fn().mockRejectedValue(noAnswer);
  await expect(retryTap(send)).rejects.toBe(noAnswer);
  expect(send).toHaveBeenCalledTimes(2);
});

it("doesn't repeat a tap the server refused", async () => {
  const refused = new FirebaseError("functions/not-found", "No room ABCD.");
  const send = vi.fn().mockRejectedValue(refused);
  await expect(retryTap(send)).rejects.toBe(refused);
  expect(send).toHaveBeenCalledTimes(1);
});
