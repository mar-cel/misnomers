// Saying these doesn't give a title away.
const SMALL_WORDS = new Set(
  "the and for with from that this your you our his her their its was were are has had not but who all one out off into".split(" "),
);

/** Words in the text that are also in the title, or another form of one. The clue rule forbids saying those. */
export function titleWordsIn(title: string, text: string): string[] {
  const stems = new Set(words(title).filter((word) => word.length > 2 && !SMALL_WORDS.has(word)).map(stem));
  return [...new Set(words(text).filter((word) => stems.has(stem(word))))];
}

function words(text: string): string[] {
  const plain = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return plain.replace(/['’]s\b/g, "").match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Rough, and English only: "swimming" and "swimmers" both become "swim". */
function stem(word: string): string {
  return word
    .replace(/(?<=.{3})(ing|ers|er|ed|es|s)$/, "")
    .replace(/(?<=.{2})([b-df-hj-np-tv-z])\1$/, "$1")
    .replace(/(?<=.{2})e$/, "");
}
