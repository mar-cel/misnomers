import { expect, it } from "vitest";
import { CODES } from "./codes";

it("has only unique 4-letter codes", () => {
  expect(CODES.filter((code) => !/^[A-Z]{4}$/.test(code))).toEqual([]);
  expect(new Set(CODES).size).toBe(CODES.length);
});
