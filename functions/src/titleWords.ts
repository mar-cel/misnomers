import { otherNumberForms } from "./numberWords";

// Saying these doesn't give a title away.
const FILLER_WORDS = new Set(
  ("a an the and or but nor so if as than of in on at to by for from with without into onto over under up down off out " +
    "about after before is are was were be been am do does did has have had can will would not no " +
    "i me my mine we us our you your he him his she her they them their it its this that these those there here " +
    "who what when where which how why s t re ve ll d m").split(" "),
);

const REDACTED = "<REDACTED>";
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** Words in the text that are also in the title, or another form of one. The clue rule forbids saying those. */
export function titleWordsIn(title: string, text: string): string[] {
  if (!hasWords(title)) return wholeTitle(title).test(text) ? [title] : [];
  const isForbidden = forbiddenBy(title);
  const numbers = otherNumberForms(title);
  const found = [...(numbers ? (text.match(numbers) ?? []) : []), ...(text.match(WORD) ?? []).filter(isForbidden)];
  return [...new Set(found.map((word) => word.toLowerCase()))];
}

export function redactTitleWords(title: string, text: string): string {
  if (!hasWords(title)) return text.replace(wholeTitle(title, "giu"), REDACTED);
  const isForbidden = forbiddenBy(title);
  const redacted = text.replace(WORD, (word) => (isForbidden(word) ? REDACTED : word));
  const numbers = otherNumberForms(title);
  return numbers ? redacted.replace(numbers, REDACTED) : redacted;
}

/** "The Who" and "???" have nothing to check word by word, so they're looked for as a whole. */
function hasWords(title: string): boolean {
  return (title.match(WORD) ?? []).map(plain).some(isChecked);
}

function wholeTitle(title: string, flags = "iu"): RegExp {
  const escaped = title.trim().replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, flags);
}

function forbiddenBy(title: string) {
  const stems = new Set((title.match(WORD) ?? []).map(plain).filter(isChecked).map(stem));
  return (word: string) => isChecked(plain(word)) && stems.has(stem(plain(word)));
}

/** Numbers count too. Symbols never get here, because WORD skips them. */
function isChecked(word: string): boolean {
  return !FILLER_WORDS.has(word);
}

/** Ignores capitals and accents. */
function plain(word: string): string {
  return word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Rough, and English only: "swimming" and "swimmers" both become "swim". */
function stem(word: string): string {
  return word
    .replace(/(?<=.{3})(ing|ers|er|ed|es|s)$/, "")
    .replace(/(?<=.{2})([b-df-hj-np-tv-z])\1$/, "$1")
    .replace(/(?<=.{2})e$/, "");
}
