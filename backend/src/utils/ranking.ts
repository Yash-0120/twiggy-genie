export type SortMode =
  "recommended" | "rating" | "price_low" | "price_high" | "nearest" | "fastest";

export interface RankingInput {
  rating: number;
  affordabilityScore: number;
  distanceKm: number | null;
  estimatedMinutes: number | null;
}

// Keep normalized scores between 0 and 1.
function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

// Calculate dish affordability relative to the user's budget.
export function calculateAffordability(price: number, budget: number): number {
  if (budget <= 0) {
    return 0;
  }

  return clamp(1 - price / budget);
}

// Calculate restaurant affordability using its price band.
export function calculateRestaurantAffordability(priceBand: number): number {
  return clamp((4 - priceBand) / 3);
}

// Calculate weighted recommendation score.
export function calculateRecommendationScore(input: RankingInput): number {
  const ratingScore = clamp(input.rating / 5);

  const affordabilityScore = clamp(input.affordabilityScore);

  let weightedScore = ratingScore * 40 + affordabilityScore * 25;

  let totalWeight = 65;

  // Include delivery ETA when available.
  if (input.estimatedMinutes !== null) {
    const etaScore = clamp(1 - input.estimatedMinutes / 120);

    weightedScore += etaScore * 20;
    totalWeight += 20;
  }

  // Include distance when available.
  if (input.distanceKm !== null) {
    const distanceScore = clamp(1 - input.distanceKm / 20);

    weightedScore += distanceScore * 15;
    totalWeight += 15;
  }

  // Normalize the final score to a 0–100 range.
  return Number(((weightedScore / totalWeight) * 100).toFixed(2));
}

// Sort nullable numbers in ascending order.
// Missing values always appear last.
export function compareNullableNumbers(
  a: number | null,
  b: number | null,
): number {
  if (a === null && b === null) {
    return 0;
  }

  if (a === null) {
    return 1;
  }

  if (b === null) {
    return -1;
  }

  return a - b;
}
