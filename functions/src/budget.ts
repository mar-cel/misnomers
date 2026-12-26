/** Money is counted in millionths of a dollar, so a token's price stays readable. */
export const DAILY_LIMIT = 3_000_000; // $3 a day across all games
export const GAME_LIMIT = 100_000; // 10 cents a day for one game, about 1,000 descriptions

/** What AI has cost on one day. */
export interface Spending {
  total: number;
  games?: Record<string, number>; // by room code
}

/** Sets money aside for one call, or returns undefined if that would pass a limit. */
export function reserve(spending: Spending | null, code: string, cost: number): Spending | undefined {
  const total = (spending?.total ?? 0) + cost;
  const game = (spending?.games?.[code] ?? 0) + cost;
  if (total > DAILY_LIMIT || game > GAME_LIMIT) return undefined;
  return { total, games: { ...spending?.games, [code]: game } };
}
