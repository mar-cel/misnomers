import { expect, it } from "vitest";
import { titleWordsIn } from "./titleWords";

it.each([
  ["Ben's old van", "Ben's first name, plus a rusty old ride", ["ben", "old"]],
  ["Taylor Swift", "Pop superstar, a real swift one", ["swift"]],
  ["Synchronized swimming", "A team of swimmers with matched moves", ["swimmers"]],
  ["The moon landing", "Where Neil would land on the big cheese", ["land"]],
  ["Baking bread", "You bake it", ["bake"]],
  ["Beyoncé", "BEYONCE, twice: Beyoncé", ["beyonce"]],
])("finds the words of %s", (title, text, found) => {
  expect(titleWordsIn(title, text)).toEqual(found);
});

it.each([
  ["Airport sushi", "Raw fish on rice, bought right before boarding"],
  ["Losing your keys", "You can't find what opens your door"], // small words are fine
  ["Bigfoot", "Hairy forest legend who needs size 30 shoes"],
  ["The Who", "The band that smashed their guitars"],
])("lets a description of %s through", (title, text) => {
  expect(titleWordsIn(title, text)).toEqual([]);
});
