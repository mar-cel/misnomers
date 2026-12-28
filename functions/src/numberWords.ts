const SMALL = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen " +
  "seventeen eighteen nineteen").split(" ");
const TENS = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const BREAK = "[\\s\\p{Pd}]+(?:and[\\s\\p{Pd}]+)?"; // "fifty-one", "one hundred and one"

/**
 * Finds the title's numbers written the other way: "fifty-one" for 51, and 11 for "Eleven". English only.
 * 1 is left out, because "one" is mostly not a number: "the one with the red nose".
 */
export function otherNumberForms(title: string): RegExp | undefined {
  const digits = (title.match(/(?<![\p{L}\p{N}])\d{1,4}(?![\p{L}\p{N}])/gu) ?? []).map(Number);
  const forms = [...digits.filter((number) => number !== 1).flatMap(spell), ...spelledIn(title)];
  if (forms.length === 0) return undefined;
  const longestFirst = forms.sort((a, b) => b.length - a.length).map((form) => form.replaceAll(" ", BREAK));
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${longestFirst.join("|")})(?![\\p{L}\\p{N}])`, "giu");
}

/** The ways to say a number up to 9999. 182 is "one hundred eighty two" and "one eighty two". */
function spell(number: number): string[] {
  if (number < 20) return [SMALL[number]!];
  if (number < 100) return [join(TENS[Math.floor(number / 10)]!, SMALL[number % 10]!)];
  if (number < 1000) return [...big(number, 100, "hundred"), ...inPairs(number)];
  return [...big(number, 1000, "thousand"), ...inPairs(number)];
}

function big(number: number, unit: number, name: string): string[] {
  const start = `${SMALL[Math.floor(number / unit)]} ${name}`;
  return number % unit === 0 ? [start] : spell(number % unit).map((rest) => `${start} ${rest}`);
}

/** 1984 is "nineteen eighty four", 707 is "seven oh seven" and 1900 is "nineteen hundred". */
function inPairs(number: number): string[] {
  const rest = number % 100;
  const end = rest === 0 ? "hundred" : rest < 10 ? `oh ${SMALL[rest]}` : spell(rest)[0];
  return spell(Math.floor(number / 100)).map((start) => `${start} ${end}`);
}

function join(tens: string, unit: string): string {
  return unit === "zero" ? tens : `${tens} ${unit}`;
}

/** "Twenty One Pilots" gives 21, and "Ocean's Eleven" gives 11. */
function spelledIn(title: string): string[] {
  const names = Array.from({ length: 98 }, (_, i) => i + 2).map((number) => ({ number, name: spell(number)[0]! }));
  const longestFirst = names.sort((a, b) => b.name.length - a.name.length);
  let left = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  return longestFirst.flatMap(({ number, name }) => {
    const found = new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "u");
    if (!found.test(left)) return [];
    left = left.replace(found, " ");
    return [String(number)];
  });
}
