import { expect, it } from "vitest";
import { redactTitleWords, titleWordsIn } from "./titleWords";

it.each([
  ["Ben's old van", "Ben's first name, plus a rusty old ride", ["ben", "old"]],
  ["Taylor Swift", "Pop superstar, a real swift one", ["swift"]],
  ["Synchronized swimming", "A team of swimmers with matched moves", ["swimmers"]],
  ["The moon landing", "Where Neil would land on the big cheese", ["land"]],
  ["Baking bread", "You bake it", ["bake"]],
  ["Go fish", "Go to the pond", ["go"]],
  ["The Who", "Rock band, the who's who of London", ["The Who"]],
  ["1984", "Orwell's 1984", ["1984"]],
  ["Apollo 13", "Tom Hanks in space, with 13 in the name", ["13"]],
  ["Area 51", "Think 'fifty-one', in Nevada", ["fifty-one"]],
  ["Blink-182", "The wink of a one-eighty-two", ["one-eighty-two"]],
  ["Blink-182", "One hundred and eighty two", ["one hundred and eighty two"]],
  ["7-Eleven", "Open from seven to 11", ["seven", "11"]],
  ["Twenty One Pilots", "21 people who fly", ["21"]],
  ["Boeing 707", "Seven oh seven, an old plane", ["seven oh seven"]],
  ["Summer of 1969", "Nineteen sixty-nine, in the sun", ["nineteen sixty-nine"]],
  ["Beyoncé", "BEYONCE, twice: Beyoncé", ["beyonce", "beyoncé"]],
])("finds the words of %s", (title, text, found) => {
  expect(titleWordsIn(title, text)).toEqual(found);
});

it.each([
  ["Airport sushi", "Raw fish on rice, bought right before boarding"],
  ["Losing your keys", "You can't find what opens your door"], // filler words are fine
  ["Grandma's casserole", "Your mom's mom made it"],
  ["Bigfoot", "Hairy forest legend who needs size 30 shoes"],
  ["The Who", "The band that smashed their guitars, whoever they are"],
  ["Apollo 13", "Tom Hanks had 113 problems in 1995"], // other numbers are fine
  ["Formula 1", "The one with the loud cars"], // "one" is mostly not a number
  ["Area 51", "Aliens, five of them"],
  ["Stage 7", "Seventy and seventeen"],
  ["Salt & pepper", "Table shakers & friends"],
  ["???", "Nobody knows"],
])("lets a description of %s through", (title, text) => {
  expect(titleWordsIn(title, text)).toEqual([]);
});

it("redacts only those words", () => {
  expect(redactTitleWords("Taylor Swift", "A real swift one, on Swift's tour.")).toBe("A real <REDACTED> one, on <REDACTED>'s tour.");
  expect(redactTitleWords("Area 51", "Aliens at #51!")).toBe("Aliens at #<REDACTED>!");
  expect(redactTitleWords("Area 51", "Say fifty-one.")).toBe("Say <REDACTED>.");
  expect(redactTitleWords("The end", "The credits roll")).toBe("The credits roll");
  expect(redactTitleWords("The Who", "It's the who, obviously")).toBe("It's <REDACTED>, obviously");
});
