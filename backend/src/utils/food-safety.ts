export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";

export interface FoodSafetyProfile {
  diet: Diet;
  allergens: string[];
}

export interface FoodSafetyDish {
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
}

// Check dietary compatibility.
export function isDietCompatible(diet: Diet, dish: FoodSafetyDish): boolean {
  switch (diet) {
    case "veg":
      return dish.veg_type === "veg";

    case "jain":
      return dish.veg_type === "veg" && dish.jain_friendly === true;

    case "eggetarian":
      return dish.veg_type === "veg" || dish.veg_type === "egg";

    case "nonveg":
      return ["veg", "egg", "nonveg"].includes(dish.veg_type);

    default:
      return false;
  }
}

// Identify allergens that conflict with the user profile.
export function getConflictingAllergens(
  userAllergens: string[],
  dishAllergens: string[],
): string[] {
  const normalizedUserAllergens = new Set(
    userAllergens.map((allergen) => allergen.trim().toLowerCase()),
  );

  return [
    ...new Set(
      dishAllergens
        .map((allergen) => allergen.trim().toLowerCase())
        .filter((allergen) => normalizedUserAllergens.has(allergen)),
    ),
  ];
}

// Perform complete food safety validation.
export function checkFoodSafety(
  profile: FoodSafetyProfile,
  dish: FoodSafetyDish,
) {
  const dietCompatible = isDietCompatible(profile.diet, dish);

  const conflictingAllergens = getConflictingAllergens(
    profile.allergens,
    dish.allergens,
  );

  const reasons: string[] = [];

  if (!dietCompatible) {
    reasons.push(`Dish is incompatible with the ${profile.diet} diet`);
  }

  if (conflictingAllergens.length > 0) {
    reasons.push(
      `Dish contains restricted allergens: ${conflictingAllergens.join(", ")}`,
    );
  }

  return {
    safe: dietCompatible && conflictingAllergens.length === 0,

    dietCompatible,
    conflictingAllergens,
    reasons,
  };
}
