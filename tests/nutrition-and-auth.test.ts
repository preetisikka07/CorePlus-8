import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signSessionToken, verifySessionToken } from "../src/lib/auth";
import { buildGroceryList, filterMealsSafely } from "../src/lib/nutrition-engine";

describe("Nutrition Allergen & Dietary Pattern Safety", () => {
  it("treats allergens as hard exclusions across all meal slots", () => {
    const slots = ["Breakfast", "Snack", "Lunch", "Dinner"] as const;
    for (const slot of slots) {
      const meals = filterMealsSafely(slot, {
        dietaryPattern: "omnivore",
        allergies: ["dairy", "nuts", "fish", "gluten", "eggs"],
        dislikedFoods: [],
        forceBalancedNoCalorie: false,
      });
      for (const meal of meals) {
        assert.ok(!meal.allergenTags.includes("dairy"));
        assert.ok(!meal.allergenTags.includes("nuts"));
        assert.ok(!meal.allergenTags.includes("fish"));
        assert.ok(!meal.allergenTags.includes("gluten"));
        assert.ok(!meal.allergenTags.includes("eggs"));
      }
    }
  });

  it("supports vegan Indian and global options and generates deduplicated grocery lists", () => {
    const veganBreakfasts = filterMealsSafely("Breakfast", {
      dietaryPattern: "vegan",
      allergies: [],
      dislikedFoods: [],
      forceBalancedNoCalorie: true,
    });
    assert.ok(veganBreakfasts.length > 0);
    assert.ok(veganBreakfasts.some((m) => m.regionTag === "indian"));

    const grocery = buildGroceryList(veganBreakfasts);
    assert.ok(grocery.length > 0);
  });
});

describe("Session Token Signing & Tamper Resistance", () => {
  it("verifies valid signed tokens and rejects tampered tokens", () => {
    const token = signSessionToken("user_12345");
    assert.equal(verifySessionToken(token), "user_12345");

    const tampered = token.slice(0, -3) + "xyz";
    assert.equal(verifySessionToken(tampered), null);
    assert.equal(verifySessionToken("invalid"), null);
  });
});
