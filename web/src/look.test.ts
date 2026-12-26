// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getLook, setLook, startLook } from "./look";

let isPhoneDark: boolean;
let phoneChanged: () => void;

beforeEach(() => {
  isPhoneDark = false;
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: isPhoneDark,
    addEventListener: (_: string, listener: () => void) => (phoneChanged = listener),
  }));
});
afterEach(() => vi.unstubAllGlobals());

const shown = () => document.documentElement.dataset.look;

it("follows the phone, also when it changes later", () => {
  isPhoneDark = true;
  startLook();
  expect(shown()).toBe("dark");
  isPhoneDark = false;
  phoneChanged();
  expect(shown()).toBe("light");
});

it("keeps a choice over the phone's setting, until it's set back", () => {
  isPhoneDark = true;
  startLook();
  setLook("light");
  startLook(); // the next visit
  expect(shown()).toBe("light");
  setLook("phone");
  expect(shown()).toBe("dark");
});

it("still switches where storage is refused", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => { throw new Error("refused"); },
    setItem: () => { throw new Error("refused"); },
  });
  setLook("dark");
  expect(shown()).toBe("dark");
  expect(getLook()).toBe("dark");
});
