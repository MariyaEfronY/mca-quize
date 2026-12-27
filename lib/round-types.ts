export type RoundNumber = 1 | 2 | 3;

export function isValidRound(value: number): value is RoundNumber {
  return value === 1 || value === 2 || value === 3;
}

export function parseRoundNumber(value: string): RoundNumber | null {
  const parsed = Number(value);

  return isValidRound(parsed) ? parsed : null;
}
