import { describe, expect, it } from "vitest";
import type { Game, GameResult } from "./game";
import { playAgain } from "./playAgain";
import { removePlayer } from "./removePlayer";
import { takeSeatBack } from "./seat";
import { newGame, noShuffle, saveAndLoad, unwrap } from "./testGame";
import { endTurn, gotIt, skipCard, skipPlayer, startTurn } from "./turn";
import { canUndo, undoTap } from "./undo";
import { cancelVeto as cancel, castVote as cast, claimCard, endVote as end, isVoting, vetoCard, vetoTimerStart, type Vote } from "./veto";

const START = 1_000_000;
const OVER = START + 60_000;
const load = (result: GameResult) => saveAndLoad(unwrap(result));

// p3 gives clues for team B, with p4. Team A is p1 and p2.
const playing = (cardCount = 4, round = 1) => load(startTurn(newGame(cardCount, { round }), "p3", START));
const got = (game: Game) => load(gotIt(game, game.room.turn.clueGiver, game.room.turn.step, START, noShuffle));
const timeUp = (game: Game) => load(endTurn(game, "p1", OVER));
const veto = (game: Game, cardId = "c1", id = "p1", now = game.room.lastTurn?.endedAt ?? OVER) => vetoCard(game, id, cardId, now);
function vote(game: Game, votes: Record<string, Vote>, cardId = "c1") {
  return Object.entries(votes).reduce((now, [id, choice]) => load(castVote(now, id, cardId, choice, vetoTimerStart(now.room) + 1)), game);
}
const skip = (game: Game) => load(skipCard(game, game.room.turn.clueGiver, game.room.turn.step, START));
const claim = (game: Game, cardId: string, now = OVER, id = "p3") => claimCard(game, id, cardId, now);
const cancelVeto = (game: Game, id: string, cardId: string) => cancel(game, id, cardId, noShuffle);
const castVote = (game: Game, id: string, cardId: string, choice: Vote, now: number) => cast(game, id, cardId, choice, now, noShuffle);
const endVote = (game: Game, id: string, now: number) => end(game, id, now, noShuffle);
const lastCards = ({ room }: Game) => room.lastTurn!.cards!.map(({ id, scored, vote }) => [id, scored, vote]);

describe("vetoing", () => {
  it("during the turn changes nothing until the turn is over", () => {
    const game = got(got(playing()));
    const flagged = load(veto(game, "c1"));
    expect({ ...flagged.room, vetoes: undefined }).toEqual({ ...game.room, vetoes: undefined });
    expect(isVoting(flagged.room)).toBe(false);
    const over = timeUp(flagged);
    expect(isVoting(over.room)).toBe(true);
    expect(over.room.vetoes).toEqual({ c1: { votes: { p1: "veto" } } });
    expect(vetoTimerStart(over.room)).toBe(OVER);
    expect(over.room.scores[0]).toEqual({ A: 0, B: 2 });
  });

  it("after the turn starts a vote, also for a second card at the same moment", () => {
    const over = timeUp(got(got(playing())));
    expect(isVoting(over.room)).toBe(false);
    const both = load(veto(load(veto(over, "c1")), "c2", "p2", OVER + 500));
    expect(both.room.vetoes).toEqual({
      c1: { startedAt: OVER, votes: { p1: "veto" } },
      c2: { startedAt: OVER + 500, votes: { p2: "veto" } },
    });
  });

  it("refuses vetoes when they're turned off, and follows the veto time", () => {
    const over = timeUp(got(playing()));
    const withSettings = (changes: object): Game =>
      ({ ...over, room: { ...over.room, settings: { ...over.room.settings, ...changes } } });
    expect(veto(withSettings({ vetoes: false }), "c1", "p1")).toEqual({ ok: false, error: "stale_tap" });
    const long = load(veto(withSettings({ vetoSeconds: 60 })));
    expect(endVote(long, "p1", OVER + 59_999)).toEqual({ ok: false, error: "time_left" });
    expect(endVote(long, "p1", OVER + 60_000).ok).toBe(true);
  });

  it("has no time limit until someone asks for a vote", () => {
    const over = timeUp(got(got(playing())));
    const game = load(veto(over, "c1", "p1", OVER + 600_000));
    expect(vetoTimerStart(game.room)).toBe(OVER + 600_000);
    expect(veto(game, "c2", "p2", OVER + 620_000)).toEqual({ ok: false, error: "time_up" });
    const done = load(endVote(game, "p1", OVER + 620_000));
    expect(veto(done, "c2", "p2", OVER + 900_000).ok).toBe(true);
  });

  it("starts the timer again, but not for a second person on the same card, or a vote", () => {
    const over = timeUp(got(got(playing())));
    let game = load(veto(over, "c1", "p1", OVER + 15_000));
    expect(vetoTimerStart(game.room)).toBe(OVER + 15_000);
    game = load(veto(game, "c1", "p2", OVER + 18_000));
    game = load(castVote(game, "p4", "c1", "keep", OVER + 19_000));
    expect(vetoTimerStart(game.room)).toBe(OVER + 15_000);
    game = load(veto(game, "c2", "p2", OVER + 30_000));
    expect(vetoTimerStart(game.room)).toBe(OVER + 30_000);
  });

  it("puts the timer back when it's cancelled, even if that time is already over", () => {
    const over = timeUp(got(got(playing())));
    const one = load(veto(over, "c1", "p1", OVER + 10_000));
    const two = load(veto(one, "c2", "p2", OVER + 25_000));
    expect(vetoTimerStart(load(cancelVeto(two, "p1", "c1")).room)).toBe(OVER + 25_000);
    const back = load(cancelVeto(two, "p2", "c2"));
    expect(vetoTimerStart(back.room)).toBe(OVER + 10_000);
    expect(endVote(back, "p1", OVER + 30_000).ok).toBe(true);
    const none = load(cancelVeto(back, "p1", "c1"));
    expect(isVoting(none.room)).toBe(false);
    expect(veto(none, "c1", "p1", OVER + 26_000).ok).toBe(true);
  });

  it("can be cancelled until someone else votes on that card", () => {
    const over = timeUp(got(got(playing())));
    const both = load(veto(load(veto(over, "c1")), "c2", "p2"));
    expect(cancelVeto(both, "p2", "c1").ok).toBe(false);
    const one = load(cancelVeto(both, "p1", "c1"));
    expect(one.room.vetoes).toEqual({ c2: { startedAt: OVER, votes: { p2: "veto" } } });
    const none = load(cancelVeto(one, "p2", "c2"));
    expect(isVoting(none.room)).toBe(false);
    expect(startTurn(none, "p1", OVER + 1).ok).toBe(true);
    expect(veto(none, "c1", "p1", OVER + 5000).ok).toBe(true); // changed their mind again
    expect(cancelVeto(vote(both, { p4: "keep" }), "p1", "c1")).toEqual({ ok: false, error: "stale_tap" });

    const during = load(veto(got(playing())));
    expect(isVoting(timeUp(load(cancelVeto(during, "p1", "c1"))).room)).toBe(false);
  });

  it("ends the vote if everyone already voted on the other cards", () => {
    let game = load(veto(timeUp(got(got(playing()))), "c2"));
    game = load(veto(game, "c1", "p2"));
    game = vote(game, { p1: "veto", p2: "veto", p3: "veto", p4: "veto" }, "c2");
    expect(isVoting(game.room)).toBe(true);
    game = load(cancelVeto(game, "p2", "c1"));
    expect(game.room.vetoes).toBeUndefined();
    expect(lastCards(game)).toEqual([["c1", true, undefined], ["c2", false, "veto"]]);
  });

  it("isn't for the clue giver during the turn, or for cards that weren't guessed this turn", () => {
    const game = got(playing());
    expect(veto(game, "c1", "p3")).toEqual({ ok: false, error: "not_your_turn" });
    expect(veto(game, "c2")).toEqual({ ok: false, error: "stale_tap" });
    expect(veto(timeUp(game), "c1", "p3").ok).toBe(true); // in the list after the turn
    expect(veto(timeUp(game), "c2")).toEqual({ ok: false, error: "stale_tap" });
    expect(veto(newGame()).ok).toBe(false);
    const next = got(load(startTurn(timeUp(game), "p1", OVER)));
    expect(veto(next, "c1", "p3")).toEqual({ ok: false, error: "stale_tap" });
    expect(next.room.vetoes).toBeUndefined();
  });

  it("is forgotten when the clue giver undoes that card", () => {
    const game = got(got(playing()));
    const undone = load(undoTap(load(veto(game, "c2")), "p3", 2, START));
    expect(isVoting(timeUp(undone).room)).toBe(false);
    const other = load(undoTap(load(veto(game, "c1")), "p3", 2, START));
    expect(isVoting(timeUp(other).room)).toBe(true);
  });
});

describe("the vote", () => {
  const voting = () => load(veto(timeUp(got(got(playing())))));

  it.each<[string, Record<string, Vote>, boolean]>([
    ["takes the point away with more against", { p2: "veto", p4: "veto", p3: "keep" }, true],
    ["keeps the point on a tie", { p2: "veto", p3: "keep", p4: "keep" }, false],
    ["keeps the point if the person who vetoed changes their mind", { p1: "keep", p2: "veto", p3: "keep", p4: "keep" }, false],
  ])("%s, as soon as everyone has voted", (_name, votes, isVetoed) => {
    const game = vote(voting(), votes);
    expect(game.room.vetoes).toBeUndefined();
    expect(game.room.scores[0]).toEqual({ A: 0, B: isVetoed ? 1 : 2 });
    expect(game.room.points).toEqual({ p1: 0, p2: 0, p3: isVetoed ? 1 : 2, p4: 0 });
    expect(lastCards(game)).toEqual([["c1", !isVetoed, isVetoed ? "veto" : "keep"], ["c2", true, undefined]]);
    expect((game.deck.order ?? []).includes("c1")).toBe(isVetoed);
    // Nobody can veto it again, and the clue giver can't overrule the group.
    expect(veto(game).ok).toBe(false);
    expect(claim(game, "c1").ok).toBe(false);
  });

  it("counts only the votes that are in when time runs out", () => {
    const game = vote(voting(), { p2: "veto" });
    expect(endVote(game, "p2", OVER + 19_999)).toEqual({ ok: false, error: "time_left" });
    const done = load(endVote(game, "p2", OVER + 20_000));
    expect(done.room.scores[0]!.B).toBe(1);
    expect(endVote(done, "p1", OVER + 20_001)).toEqual({ ok: false, error: "wrong_screen" });
    expect(castVote(game, "p2", "c1", "keep", OVER + 20_000)).toEqual({ ok: false, error: "time_up" });
  });

  it.each<[string, Record<string, Vote>, number]>([
    ["nobody else votes", {}, 2],
    ["the only other person is against it", { p2: "keep" }, 2],
    ["one other person agrees", { p2: "veto" }, 1],
    ["two agree and one doesn't", { p2: "veto", p4: "keep" }, 1],
  ])("when %s, leaves the team with the right points", (_name, votes, points) => {
    const done = load(endVote(vote(voting(), votes), "p1", OVER + 20_000));
    expect(done.room.scores[0]!.B).toBe(points);
  });

  it("holds the game until it's over", () => {
    const game = voting();
    expect(startTurn(game, "p1", OVER)).toEqual({ ok: false, error: "vote_open" });
    expect(skipPlayer(game, "p2", "p1")).toEqual({ ok: false, error: "vote_open" });
    expect(removePlayer(game, "p2", "p1")).toEqual({ ok: false, error: "vote_open" });
    const results = load(veto(got(playing(1, 3))));
    expect(playAgain(results, "p1")).toEqual({ ok: false, error: "vote_open" });
  });

  it("moves with a player who gets their place back", () => {
    const moved = takeSeatBack({ ...voting(), seatKeys: { p1: "key" } }, "new", "key")!;
    expect(moved.room.vetoes!.c1!.votes).toEqual({ new: "veto" });
  });
});

describe("around the end of a round", () => {
  it.each([[1, "between_rounds"], [3, "results"]])("reopens round %i when its last card is vetoed", (round, screen) => {
    const over = got(got(playing(2, round)));
    expect(canUndo(over.room, "p3")).toBe(false); // the vote takes its place
    const game = load(veto(over, "c2"));
    expect(game.room.screen).toBe(screen);
    expect(canUndo(game.room, "p3")).toBe(false);
    const done = vote(game, { p2: "veto", p3: "veto", p4: "veto" }, "c2");
    expect(done.room).toMatchObject({ screen: "between_turns", round, turn: { clueGiver: "p1", cardsLeft: 1 } });
    expect(done.deck.order).toEqual(["c2"]);
  });

  it("stays over when the vote keeps the point, and starts the vote when the last card ends the turn", () => {
    const game = got(load(veto(got(playing(2)))));
    expect(isVoting(game.room)).toBe(true);
    expect(canUndo(game.room, "p3")).toBe(false);
    const done = vote(game, { p1: "keep", p2: "keep", p3: "keep", p4: "keep" });
    expect(done.room).toMatchObject({ screen: "between_rounds", round: 2, scores: [{ B: 2 }, {}, {}] });
  });

  it("reopens it once when two cards lose their point", () => {
    let game = load(veto(load(veto(got(got(playing(2))), "c1")), "c2"));
    game = vote(vote(game, { p2: "veto" }, "c1"), { p2: "veto" }, "c2");
    game = load(endVote(game, "p1", OVER + 20_000));
    expect(game.room).toMatchObject({ screen: "between_turns", round: 1, scores: [{ A: 0, B: 0 }, {}, {}] });
    expect(game.deck.order).toEqual(["c1", "c2"]);
  });
});

describe("a skipped card", () => {
  // c1 is skipped, c2 is guessed, and c3 is on screen when time runs out.
  const over = () => timeUp(got(skip(playing())));

  it("shows to everyone once the clue giver asks for a vote, and starts the timer", () => {
    expect(JSON.stringify(over().room)).not.toMatch(/card [13]/);
    const game = load(claim(over(), "c1", OVER + 5000));
    expect(game.room.lastTurn!.cards!.at(-1)).toEqual({ id: "c1", title: "card 1", scored: false, skipped: true });
    expect(game.room.vetoes).toEqual({ c1: { startedAt: OVER + 5000, votes: { p3: "keep" } } });
    expect(JSON.stringify(game.room)).not.toContain("card 3");
    expect(game.room.scores[0]).toEqual({ A: 0, B: 1 });
  });

  it("is only for the clue giver, after the turn, and once per card", () => {
    expect(claim(over(), "c1", OVER, "p4")).toEqual({ ok: false, error: "not_your_turn" });
    expect(claim(skip(playing()), "c1")).toEqual({ ok: false, error: "wrong_screen" });
    expect(claim(over(), "c1", OVER + 600_000).ok).toBe(true);
    expect(claim(load(veto(over(), "c2")), "c1", OVER + 20_000)).toEqual({ ok: false, error: "time_up" });
    expect(claim(over(), "c2")).toEqual({ ok: false, error: "stale_tap" });
    expect(claim(over(), "c4")).toEqual({ ok: false, error: "stale_tap" });
    expect(veto(over(), "c1")).toEqual({ ok: false, error: "stale_tap" });
    expect(claim(load(claim(over(), "c1")), "c1")).toEqual({ ok: false, error: "stale_tap" });
    const off = over();
    off.room.settings.vetoes = false;
    expect(claim(off, "c1")).toEqual({ ok: false, error: "stale_tap" });
  });

  it("is hidden again when it's cancelled, until someone else votes", () => {
    const game = load(claim(over(), "c1"));
    expect(load(cancelVeto(game, "p3", "c1")).room).toEqual(over().room);
    expect(cancelVeto(vote(game, { p4: "keep" }), "p3", "c1")).toEqual({ ok: false, error: "stale_tap" });
    expect(cancelVeto(vote(game, { p3: "veto" }), "p3", "c1")).toEqual({ ok: false, error: "stale_tap" });
  });

  it.each<[string, Record<string, Vote>, boolean]>([
    ["scores with more for it", { p4: "keep", p1: "veto", p2: "keep" }, true],
    ["stays skipped on a tie", { p4: "keep", p1: "veto", p2: "veto" }, false],
  ])("%s", (_name, votes, isScored) => {
    const game = vote(load(claim(over(), "c1")), votes);
    expect(isVoting(game.room)).toBe(false);
    expect(game.room.scores[0]!.B).toBe(isScored ? 2 : 1);
    expect(game.room.points!.p3).toBe(isScored ? 2 : 1);
    expect(game.room.lastTurn!.points).toBe(isScored ? 2 : 1);
    expect(game.deck.order!.includes("c1")).toBe(!isScored);
    expect(game.room.lastTurn!.cards!.at(-1)).toEqual(
      isScored
        ? { id: "c1", title: "card 1", scored: true, vote: "keep" }
        : { id: "c1", title: "card 1", scored: false, skipped: true, vote: "veto" },
    );
    expect(claim(game, "c1").ok).toBe(false);
    expect(veto(game, "c1").ok).toBe(false);
  });

  it("needs one more person than the clue giver", () => {
    const alone = load(claim(over(), "c1"));
    expect(load(endVote(alone, "p1", OVER + 20_000)).room.scores[0]!.B).toBe(1);
    expect(load(endVote(vote(alone, { p4: "keep" }), "p1", OVER + 20_000)).room.scores[0]!.B).toBe(2);
  });

  it.each([[1, "between_rounds"], [3, "results"]])("can end round %i, but not if another card lost its point", (round, screen) => {
    const left = timeUp(got(playing(2, round))); // c2 is the last one in the deck
    const claimed = vote(load(claim(left, "c2")), { p4: "keep" }, "c2");
    const won = load(endVote(claimed, "p1", OVER + 20_000));
    expect(won.room).toMatchObject({ screen, lastTurn: { points: 2 } });
    expect(won.room.scores[round - 1]).toEqual({ A: 0, B: 2 });
    const both = load(endVote(vote(load(veto(claimed, "c1")), { p2: "veto" }), "p1", OVER + 20_000));
    expect(both.room).toMatchObject({ screen: "between_turns", round, turn: { cardsLeft: 1 }, lastTurn: { points: 1 } });
    expect(both.deck.order).toEqual(["c1"]);
  });
});
