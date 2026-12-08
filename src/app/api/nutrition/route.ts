import { NextResponse } from "next/server";
import { FOOD_CATALOG, MEAL_TEMPLATES, MealSlot } from "@/data/nutrition";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildGroceryList,
  filterMealsSafely,
  suggestProteinBoosters,
} from "@/lib/nutrition-engine";
import {
  getUserSafetyContext,
  provisionUserProgrammeAndMeals,
  safeJsonArray,
} from "@/lib/programme-service";
import { evaluateProgrammeEligibility } from "@/lib/safety";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await provisionUserProgrammeAndMeals(userId);
  const safetyCtx = await getUserSafetyContext(userId);
  const eligibility = evaluateProgrammeEligibility(safetyCtx);
  const dietPref = await prisma.dietaryPreference.findUnique({ where: { userId } });
  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { dailyProteinTargetG: true },
  });

  const mealPlan = await prisma.mealPlan.findFirst({
    where: { userId },
    include: { meals: true },
  });

  const water = await prisma.waterLog.findUnique({
    where: { userId_logDate: { userId, logDate: todayKey() } },
  });

  const foodLogs = await prisma.foodLogEntry.findMany({
    where: { userId, logDate: todayKey() },
    orderBy: { createdAt: "desc" },
  });

  const forceBalanced =
    eligibility.forceBalancedNutritionNoCalories || Boolean(dietPref?.useBalancedNoCalorie);

  const selectedTemplates = (mealPlan?.meals ?? [])
    .map((m) => MEAL_TEMPLATES.find((t) => t.title === m.title))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const groceryList = buildGroceryList(selectedTemplates);

  const loggedProteinG = foodLogs.reduce((sum, f) => sum + f.proteinG, 0);
  const targetProteinG = user?.dailyProteinTargetG ?? 90;
  const proteinBoosters = suggestProteinBoosters({
    remainingProteinG: targetProteinG - loggedProteinG,
    dietaryPattern: dietPref?.dietaryPattern ?? "omnivore",
    allergies: safeJsonArray(dietPref?.allergiesJson),
  });

  return NextResponse.json({
    mealPlan,
    balancedMode: forceBalanced,
    balancedModeLocked: eligibility.forceBalancedNutritionNoCalories,
    dietaryPreference: dietPref
      ? {
          ...dietPref,
          allergies: safeJsonArray(dietPref.allergiesJson),
          intolerances: safeJsonArray(dietPref.intolerancesJson),
          culturalPreferences: safeJsonArray(dietPref.culturalPreferencesJson),
          dislikedFoods: safeJsonArray(dietPref.dislikedFoodsJson),
        }
      : null,
    waterLog: water ?? { logDate: todayKey(), mlAmount: 0, targetMl: 2500 },
    foodLogs,
    proteinSummary: {
      loggedG: Math.round(loggedProteinG),
      targetG: targetProteinG,
      ...proteinBoosters,
    },
    groceryList,
    foodCatalog: FOOD_CATALOG,
    dietitianNotice: eligibility.forceBalancedNutritionNoCalories
      ? "Balanced meal guidance active (calories hidden for safety). Consult a qualified dietitian or clinician for individualized medical or youth nutrition needs."
      : "Nutrition figures are general IFCT/USDA reference estimates only. Consult a registered dietitian for clinical nutrition needs.",
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = String(body?.action || "");

    const safetyCtx = await getUserSafetyContext(userId);
    const eligibility = evaluateProgrammeEligibility(safetyCtx);
    const dietPref = await prisma.dietaryPreference.findUnique({ where: { userId } });
    const forceBalanced =
      eligibility.forceBalancedNutritionNoCalories || Boolean(dietPref?.useBalancedNoCalorie);

    if (action === "shuffle_meal") {
      const slot = String(body?.slot || "Breakfast") as MealSlot;
      const mealPlan = await prisma.mealPlan.findFirst({
        where: { userId },
        include: { meals: true },
      });
      if (!mealPlan) {
        return NextResponse.json({ error: "Meal plan not found." }, { status: 404 });
      }

      const allergies = safeJsonArray(dietPref?.allergiesJson);
      const disliked = safeJsonArray(dietPref?.dislikedFoodsJson);
      const pattern = dietPref?.dietaryPattern ?? "omnivore";
      const candidates = filterMealsSafely(slot, {
        dietaryPattern: pattern,
        allergies,
        dislikedFoods: disliked,
        forceBalancedNoCalorie: forceBalanced,
      });

      if (candidates.length === 0) {
        return NextResponse.json(
          {
            error:
              "No pre-built template matches all allergen and dietary exclusions for this slot. Use Edit Meal to customize safely.",
          },
          { status: 422 }
        );
      }

      const currentMeal = mealPlan.meals.find((m) => m.slot === slot);
      const currentIndex = candidates.findIndex((c) => c.title === currentMeal?.title);
      const next = candidates[(currentIndex + 1) % candidates.length];

      if (currentMeal) {
        await prisma.meal.update({
          where: { id: currentMeal.id },
          data: {
            title: next.title,
            itemsJson: JSON.stringify(next.items),
            caloriesEst: forceBalanced ? null : next.caloriesEst,
            proteinGramsEst: forceBalanced ? null : next.proteinGramsEst,
            carbsGramsEst: forceBalanced ? null : next.carbsGramsEst,
            fatGramsEst: forceBalanced ? null : next.fatGramsEst,
            fibreGramsEst: forceBalanced ? null : next.fibreGramsEst,
            regionTag: next.regionTag,
            dietaryTagsJson: JSON.stringify(next.dietaryTags),
            allergenTagsJson: JSON.stringify(next.allergenTags),
            isCustom: false,
          },
        });
      }

      return NextResponse.json({ ok: true, meal: next });
    }

    if (action === "log_food") {
      const foodId = body?.foodId ? String(body.foodId) : null;
      const quantity = Math.max(0.25, Math.min(20, Number(body?.quantity ?? 1)));
      const catalogItem = foodId ? FOOD_CATALOG.find((f) => f.id === foodId) : undefined;
      const foodName = catalogItem?.name ?? String(body?.foodName || "Quick Food");
      const allergies = safeJsonArray(dietPref?.allergiesJson).map((a) => a.toLowerCase());
      const hitAllergen = allergies.find(
        (a) =>
          a &&
          (foodName.toLowerCase().includes(a) ||
            catalogItem?.allergenTags.some((t) => t.toLowerCase() === a))
      );
      if (hitAllergen) {
        return NextResponse.json(
          { error: `Allergen safety check: "${hitAllergen}" is excluded from your profile.` },
          { status: 400 }
        );
      }

      const entry = await prisma.foodLogEntry.create({
        data: {
          userId,
          logDate: todayKey(),
          slot: String(body?.slot || catalogItem?.category || "Snack"),
          foodId,
          foodName,
          portionLabel: catalogItem?.servingSize ?? String(body?.portionLabel || "1 serving"),
          quantity,
          caloriesEst: forceBalanced
            ? 0
            : Math.round((catalogItem?.caloriesEst ?? Number(body?.caloriesEst ?? 150)) * quantity),
          proteinG: Number(((catalogItem?.proteinG ?? Number(body?.proteinG ?? 5)) * quantity).toFixed(1)),
          carbsG: Number(((catalogItem?.carbsG ?? Number(body?.carbsG ?? 15)) * quantity).toFixed(1)),
          fatG: Number(((catalogItem?.fatG ?? Number(body?.fatG ?? 4)) * quantity).toFixed(1)),
          fibreG: Number(((catalogItem?.fibreG ?? Number(body?.fibreG ?? 2)) * quantity).toFixed(1)),
        },
      });
      return NextResponse.json({ ok: true, entry });
    }

    if (action === "delete_food") {
      const entryId = String(body?.entryId || "");
      await prisma.foodLogEntry.deleteMany({
        where: { id: entryId, userId },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "barcode_lookup") {
      const code = String(body?.barcode || "").replace(/\D/g, "");
      if (code.length < 6) {
        return NextResponse.json({ error: "Enter a valid numeric barcode." }, { status: 400 });
      }
      try {
        const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${code}.json`);
        const data = await res.json();
        if (data?.status === 1 && data.product) {
          const p = data.product;
          const n = p.nutriments ?? {};
          return NextResponse.json({
            ok: true,
            item: {
              foodName: p.product_name || `Barcode ${code}`,
              portionLabel: p.serving_size || "100g",
              caloriesEst: Math.round(Number(n["energy-kcal_100g"] ?? 0)),
              proteinG: Number(n.proteins_100g ?? 0),
              carbsG: Number(n.carbohydrates_100g ?? 0),
              fatG: Number(n.fat_100g ?? 0),
              fibreG: Number(n.fiber_100g ?? 0),
            },
          });
        }
      } catch {
        // Offline / sandbox fallback
      }
      return NextResponse.json(
        { error: "Barcode not found offline or in OpenFoodFacts; use manual portion log." },
        { status: 404 }
      );
    }

    if (action === "update_meal") {
      const mealId = String(body?.mealId || "");
      const title = String(body?.title || "Custom Meal").trim();
      const items: string[] = Array.isArray(body?.items)
        ? body.items.map(String).filter(Boolean)
        : [];

      const meal = await prisma.meal.findUnique({
        where: { id: mealId },
        include: { mealPlan: true },
      });
      if (!meal || meal.mealPlan.userId !== userId) {
        return NextResponse.json({ error: "Meal not found." }, { status: 404 });
      }

      const allergies = safeJsonArray(dietPref?.allergiesJson).map((a) => a.toLowerCase());
      const combinedText = `${title} ${items.join(" ")}`.toLowerCase();
      const hitAllergen = allergies.find((a) => a && combinedText.includes(a));
      if (hitAllergen) {
        await prisma.safetyEvent.create({
          data: {
            userId,
            eventType: "allergen_exclusion",
            severity: "warning",
            triggerSource: "custom_meal_edit",
            messageShown: `Blocked custom meal containing declared allergen: ${hitAllergen}`,
            actionTaken: "Prevented saving meal with allergen.",
          },
        });
        return NextResponse.json(
          { error: `Allergen safety check: "${hitAllergen}" is in your hard exclusion list.` },
          { status: 400 }
        );
      }

      await prisma.meal.update({
        where: { id: mealId },
        data: {
          title,
          itemsJson: JSON.stringify(items),
          isCustom: true,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "add_water") {
      const deltaMl = Number(body?.deltaMl ?? 250);
      const date = todayKey();
      const existing = await prisma.waterLog.findUnique({
        where: { userId_logDate: { userId, logDate: date } },
      });
      const nextAmount = Math.max(0, Math.min(5000, (existing?.mlAmount ?? 0) + deltaMl));
      const updated = await prisma.waterLog.upsert({
        where: { userId_logDate: { userId, logDate: date } },
        update: { mlAmount: nextAmount },
        create: { userId, logDate: date, mlAmount: nextAmount, targetMl: 2500 },
      });
      return NextResponse.json({ ok: true, waterLog: updated });
    }

    if (action === "toggle_balanced_mode") {
      if (eligibility.forceBalancedNutritionNoCalories) {
        return NextResponse.json(
          { error: "Balanced no-calorie mode is locked on by safety rules." },
          { status: 400 }
        );
      }
      const nextBalanced = Boolean(body?.balancedMode);
      await prisma.dietaryPreference.updateMany({
        where: { userId },
        data: { useBalancedNoCalorie: nextBalanced },
      });
      await prisma.mealPlan.updateMany({
        where: { userId },
        data: { balancedMode: nextBalanced },
      });
      return NextResponse.json({ ok: true, balancedMode: nextBalanced });
    }

    return NextResponse.json({ error: "Unsupported nutrition action." }, { status: 400 });
  } catch (err) {
    console.error("Nutrition POST error:", err);
    return NextResponse.json({ error: "Failed to update nutrition data." }, { status: 500 });
  }
}
