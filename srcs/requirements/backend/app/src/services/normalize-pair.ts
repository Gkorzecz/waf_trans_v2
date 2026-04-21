// ./services/normalize-pair.ts

// Normalize a pair of user IDs so that the smaller ID is always first
export const normalizePair = (a: number, b: number): { lowerId: number; higherId: number } => {
  return {
    lowerId: Math.min(a, b),
    higherId: Math.max(a, b)
  };
}
