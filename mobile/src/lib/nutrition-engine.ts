import { FOOD_CATALOG, FoodCatalogItem, MEAL_TEMPLATES, MealSlot, MealTemplate } from "../data/nutrition";

export interface NutritionFilterInput {
  dietaryPattern: string; // omnivore | vegetarian | vegan | eggetarian | pescatarian
  allergies: string[]; // hard exclusions
  dislikedFoods: string[];
  preferredRegions?: ("indian" | "global")[];
  forceBalancedNoCalorie: boolean;
}

export function filterMealsSafely(
  slot: MealSlot,
  input: NutritionFilterInput
): MealTemplate[] {
  const allergiesLower = input.allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const dislikedLower = input.dislikedFoods.map((d) => d.toLowerCase().trim()).filter(Boolean);
  const pattern = input.dietaryPattern.toLowerCase();

  return MEAL_TEMPLATES.filter((meal) => {
    if (meal.slot !== slot) return false;

    // Dietary pattern check
    if (!meal.dietaryTags.includes(pattern)) return false;

    // HARD allergen exclusion (matches allergenTags OR explicit food text)
    for (const allergen of allergiesLower) {
      if (meal.allergenTags.some((t) => t.toLowerCase() === allergen)) {
        return false;
      }
      if (meal.items.some((item) => item.toLowerCase().includes(allergen))) {
        return false;
      }
    }

    // Disliked foods filter
    for (const disliked of dislikedLower) {
      if (
        meal.title.toLowerCase().includes(disliked) ||
        meal.items.some((item) => item.toLowerCase().includes(disliked))
      ) {
        return false;
      }
    }

    if (input.preferredRegions && input.preferredRegions.length > 0) {
      if (!input.preferredRegions.includes(meal.regionTag)) return false;
    }

    return true;
  });
}

export function buildGroceryList(meals: MealTemplate[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const meal of meals) {
    for (const item of meal.groceryItems) {
      const key = item.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(item.trim());
      }
    }
  }
  return list;
}

export function suggestProteinBoosters(params: {
  remainingProteinG: number;
  dietaryPattern: string;
  allergies: string[];
}): {
  remainingProteinG: number;
  suggestions: FoodCatalogItem[];
} {
  const allergiesLower = params.allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);
  const pattern = params.dietaryPattern.toLowerCase();

  const safeFoods = FOOD_CATALOG.filter((food) => {
    if (!food.dietaryTags.includes(pattern)) return false;
    for (const allergen of allergiesLower) {
      if (food.allergenTags.some((t) => t.toLowerCase() === allergen)) return false;
      if (food.name.toLowerCase().includes(allergen)) return false;
    }
    return food.proteinG >= 9;
  }).sort((a, b) => b.proteinG - a.proteinG);

  return {
    remainingProteinG: Math.max(0, Math.round(params.remainingProteinG)),
    suggestions: safeFoods.slice(0, 3),
  };
}
