/** "1 person", "2 people" or "2 more people". */
export function people(count: number, before = "") {
  return `${count} ${before}${count === 1 ? "person" : "people"}`;
}
