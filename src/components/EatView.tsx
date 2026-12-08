"use client";

import React, { useEffect, useState } from "react";
import {
  AlarmClock,
  Barcode,
  ChevronLeft,
  Droplets,
  Edit3,
  Plus,
  ShoppingBag,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FoodCatalogItem, MealSlot } from "@/data/nutrition";
import { AdSlot } from "./AdSlot";

interface MealRecord {
  id: string;
  slot: MealSlot;
  title: string;
  itemsJson: string;
  caloriesEst: number | null;
  proteinGramsEst: number | null;
  carbsGramsEst: number | null;
  fatGramsEst: number | null;
  fibreGramsEst: number | null;
  regionTag: string;
  allergenTagsJson: string;
}

interface FoodLogItem {
  id: string;
  foodName: string;
  portionLabel: string;
  quantity: number;
  caloriesEst: number;
  proteinG: number;
}

interface EatViewProps {
  isPro?: boolean;
  onBackHome: () => void;
  onOpenPaywall?: () => void;
}

const SLOTS: MealSlot[] = ["Breakfast", "Snack", "Lunch", "Dinner"];

export function EatView({ isPro = false, onBackHome, onOpenPaywall }: EatViewProps) {
  const [activeSlot, setActiveSlot] = useState<MealSlot>("Breakfast");
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [balancedMode, setBalancedMode] = useState(false);
  const [balancedLocked, setBalancedLocked] = useState(false);
  const [waterMl, setWaterMl] = useState(0);
  const [waterTargetMl, setWaterTargetMl] = useState(2500);
  const [groceryList, setGroceryList] = useState<string[]>([]);
  const [foodCatalog, setFoodCatalog] = useState<FoodCatalogItem[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLogItem[]>([]);
  const [proteinSummary, setProteinSummary] = useState<{
    loggedG: number;
    targetG: number;
    remainingProteinG: number;
    suggestions: FoodCatalogItem[];
  } | null>(null);
  const [showProteinBoosters, setShowProteinBoosters] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState("");
  const [portionQty, setPortionQty] = useState(1);
  const [barcodeInput, setBarcodeInput] = useState("");

  const [notice, setNotice] = useState("");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [showGrocery, setShowGrocery] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editItemsText, setEditItemsText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadNutrition() {
    setLoading(true);
    try {
      const res = await fetch("/api/nutrition");
      const data = await res.json();
      setMeals(data.mealPlan?.meals ?? []);
      setBalancedMode(Boolean(data.balancedMode));
      setBalancedLocked(Boolean(data.balancedModeLocked));
      setWaterMl(data.waterLog?.mlAmount ?? 0);
      setWaterTargetMl(data.waterLog?.targetMl ?? 2500);
      setGroceryList(data.groceryList ?? []);
      setFoodCatalog(data.foodCatalog ?? []);
      setFoodLogs(data.foodLogs ?? []);
      setProteinSummary(data.proteinSummary ?? null);
      if (!selectedFoodId && data.foodCatalog?.length > 0) {
        setSelectedFoodId(data.foodCatalog[0].id);
      }
      setNotice(data.dietitianNotice ?? "");
      setAllergies(data.dietaryPreference?.allergies ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNutrition();
  }, []);

  const currentMeal = meals.find((m) => m.slot === activeSlot);
  const parsedItems: string[] = currentMeal
    ? (() => {
        try {
          return JSON.parse(currentMeal.itemsJson);
        } catch {
          return [];
        }
      })()
    : [];

  async function handleShuffleMeal() {
    setErrorMsg(null);
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "shuffle_meal", slot: activeSlot }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error ?? "Unable to shuffle meal.");
      return;
    }
    await loadNutrition();
  }

  async function handleQuickLogFood(foodId: string, qty = 1) {
    setErrorMsg(null);
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "log_food", foodId, quantity: qty, slot: activeSlot }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error ?? "Unable to log food.");
      return;
    }
    await loadNutrition();
  }

  async function handleBarcodeLookup() {
    setErrorMsg(null);
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "barcode_lookup", barcode: barcodeInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error);
      return;
    }
    const item = data.item;
    await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "log_food",
        foodName: item.foodName,
        portionLabel: item.portionLabel,
        caloriesEst: item.caloriesEst,
        proteinG: item.proteinG,
        slot: activeSlot,
      }),
    });
    setBarcodeInput("");
    await loadNutrition();
  }

  async function handleAddWater(deltaMl: number) {
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_water", deltaMl }),
    });
    const data = await res.json();
    if (data.waterLog) {
      setWaterMl(data.waterLog.mlAmount);
    }
  }

  async function handleSaveCustomMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!currentMeal) return;
    setErrorMsg(null);
    const items = editItemsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_meal",
        mealId: currentMeal.id,
        title: editTitle,
        items,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error ?? "Unable to save meal.");
      return;
    }
    setEditing(false);
    await loadNutrition();
  }

  async function handleToggleBalanced() {
    setErrorMsg(null);
    const res = await fetch("/api/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_balanced_mode", balancedMode: !balancedMode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error);
      return;
    }
    await loadNutrition();
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-20 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
        <button
          onClick={onBackHome}
          className="flex items-center gap-1 text-sm font-semibold text-[#E10600] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Home
        </button>
        <h1 className="text-base font-bold text-white">Eat & Habits</h1>
        <button
          onClick={() => setShowReminders((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800"
          aria-label="Meal reminder settings"
        >
          <AlarmClock className="h-5 w-5" />
        </button>
      </header>

      <div className="grid grid-cols-4 border-b border-zinc-900 bg-[#0b0b0d]">
        {SLOTS.map((slot) => (
          <button
            key={slot}
            onClick={() => {
              setActiveSlot(slot);
              setEditing(false);
              setErrorMsg(null);
            }}
            className={`py-3 text-sm font-semibold transition ${
              activeSlot === slot
                ? "border-b-2 border-[#E10600] text-[#E10600]"
                : "text-zinc-300 hover:text-white"
            }`}
          >
            {slot}
          </button>
        ))}
      </div>

      <button
        onClick={handleShuffleMeal}
        className="flex w-full flex-col items-center justify-center bg-zinc-700/70 py-2.5 text-white transition hover:bg-zinc-700"
      >
        <Shuffle className="h-5 w-5" />
        <span className="mt-0.5 text-xs font-semibold">Shuffle Meal</span>
      </button>

      {showReminders && (
        <div className="mx-4 mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
          <p className="font-semibold text-white">Flexible Meal Reminders</p>
          <p className="mt-1 text-zinc-400">
            Meal timing is flexible and personal; focus on protein consistency and balanced meals.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="mx-4 mt-4 rounded-xl border border-red-700 bg-red-950/60 p-3 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="space-y-5 p-4 pb-24">
        {loading && (
          <div className="animate-pulse space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4">
            <div className="h-4 w-40 rounded bg-zinc-800" />
            <div className="h-2.5 w-full rounded bg-zinc-800" />
            <div className="h-10 w-full rounded-xl bg-zinc-800" />
          </div>
        )}
        {/* Portion-Aware Protein & Daily Habit Logger */}
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Portion-Aware Habit Log</h2>
              {!balancedMode && proteinSummary && (
                <p className="text-xs text-zinc-400">
                  Daily Protein: <strong className="text-white">{proteinSummary.loggedG}g</strong> /{" "}
                  {proteinSummary.targetG}g ({proteinSummary.remainingProteinG}g gap)
                </p>
              )}
            </div>
            <button
              onClick={() => setShowProteinBoosters((v) => !v)}
              className="flex items-center gap-1 rounded-lg bg-[#E10600] px-3 py-1.5 text-[11px] font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" /> Hit My Protein Today
            </button>
          </div>

          {!balancedMode && proteinSummary && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{
                  width: `${Math.min(100, Math.round((proteinSummary.loggedG / Math.max(1, proteinSummary.targetG)) * 100))}%`,
                }}
              />
            </div>
          )}

          {showProteinBoosters && proteinSummary && (
            <div className="space-y-2 rounded-xl border border-emerald-800/70 bg-emerald-950/30 p-3 text-xs">
              <p className="font-bold text-emerald-300">
                Safe High-Protein Swaps (Allergen & Diet Filtered)
              </p>
              {proteinSummary.suggestions.length === 0 ? (
                <p className="text-zinc-300">
                  No preset suggestions match all dietary/allergen filters.
                </p>
              ) : (
                proteinSummary.suggestions.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span>
                      {item.name} ({item.proteinG}g P)
                    </span>
                    <button
                      onClick={() => handleQuickLogFood(item.id, 1)}
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      + Log
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Household Indian + Global Portion Picker */}
          <div className="flex gap-2">
            <select
              value={selectedFoodId}
              onChange={(e) => setSelectedFoodId(e.target.value)}
              className="flex-1 rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-xs text-white"
            >
              {foodCatalog.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.servingSize})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={portionQty}
              onChange={(e) => setPortionQty(Number(e.target.value))}
              className="w-16 rounded-lg border border-zinc-700 bg-black px-2 py-2 text-center text-xs text-white"
            />
            <button
              onClick={() => selectedFoodId && handleQuickLogFood(selectedFoodId, portionQty)}
              className="flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-white hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" /> Log
            </button>
          </div>

          {/* Barcode lookup */}
          <div className="flex gap-2">
            <input
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Barcode number (OpenFoodFacts lookup)"
              className="flex-1 rounded-lg border border-zinc-800 bg-black px-2.5 py-1.5 text-xs text-white"
            />
            <button
              onClick={handleBarcodeLookup}
              className="flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-200"
            >
              <Barcode className="h-3.5 w-3.5" /> Lookup
            </button>
          </div>

          {foodLogs.length > 0 && (
            <ul className="space-y-1.5 border-t border-zinc-800 pt-2 text-xs">
              {foodLogs.map((fl) => (
                <li key={fl.id} className="flex items-center justify-between text-zinc-300">
                  <span>
                    {fl.quantity}x {fl.foodName}
                    {!balancedMode && ` • ${fl.proteinG}g P (~${fl.caloriesEst} kcal)`}
                  </span>
                  <button
                    onClick={async () => {
                      await fetch("/api/nutrition", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "delete_food", entryId: fl.id }),
                      });
                      await loadNutrition();
                    }}
                    className="text-red-400"
                    aria-label="Remove logged item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Active Slot Meal Card */}
        {loading ? (
          <p className="text-sm text-zinc-400">Loading your meal plan...</p>
        ) : currentMeal ? (
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-white">{activeSlot}</h2>
                <p className="text-sm font-medium text-zinc-300">{currentMeal.title}</p>
                <span className="mt-1 inline-block rounded bg-zinc-900 px-2 py-0.5 text-[11px] uppercase tracking-wide text-zinc-400">
                  {currentMeal.regionTag === "indian" ? "Indian Home-Style" : "Global"}
                </span>
              </div>
              <button
                onClick={() => {
                  setEditTitle(currentMeal.title);
                  setEditItemsText(parsedItems.join("\n"));
                  setEditing((v) => !v);
                }}
                className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-900"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
            </div>

            {editing ? (
              <form
                onSubmit={handleSaveCustomMeal}
                className="mt-3 space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
              >
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2 text-sm text-white"
                />
                <textarea
                  rows={4}
                  value={editItemsText}
                  onChange={(e) => setEditItemsText(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2 text-sm text-white"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[#E10600] px-4 py-2 text-xs font-bold text-white"
                  >
                    Save Meal
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <ul className="mt-3 space-y-2 text-sm text-zinc-100">
                {parsedItems.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {!balancedMode && currentMeal.caloriesEst !== null && (
              <div className="mt-4 grid grid-cols-5 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-center text-xs">
                <div>
                  <p className="text-zinc-400">Est. kcal</p>
                  <p className="font-bold text-white">{currentMeal.caloriesEst}</p>
                </div>
                <div>
                  <p className="text-zinc-400">Protein</p>
                  <p className="font-bold text-white">{currentMeal.proteinGramsEst}g</p>
                </div>
                <div>
                  <p className="text-zinc-400">Carbs</p>
                  <p className="font-bold text-white">{currentMeal.carbsGramsEst}g</p>
                </div>
                <div>
                  <p className="text-zinc-400">Fat</p>
                  <p className="font-bold text-white">{currentMeal.fatGramsEst}g</p>
                </div>
                <div>
                  <p className="text-zinc-400">Fibre</p>
                  <p className="font-bold text-white">{currentMeal.fibreGramsEst}g</p>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* Hydration Card */}
        <div className="rounded-xl border border-zinc-800 bg-[#121214] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-sky-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Hydration</h3>
                <p className="text-xs text-zinc-400">
                  {waterMl} ml / ~{waterTargetMl} ml
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleAddWater(-250)}
                className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs font-semibold text-zinc-300"
              >
                -250ml
              </button>
              <button
                onClick={() => handleAddWater(250)}
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                +250ml
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowGrocery((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white"
          >
            <ShoppingBag className="h-4 w-4 text-[#E10600]" />
            {showGrocery ? "Hide Grocery List" : `Grocery List (${groceryList.length})`}
          </button>
          <button
            onClick={handleToggleBalanced}
            disabled={balancedLocked}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-300 disabled:opacity-60"
          >
            {balancedMode
              ? balancedLocked
                ? "Balanced Mode (Safety Locked ON)"
                : "Balanced Mode (No Calories): ON"
              : "Switch to Balanced Mode (Hide Calories)"}
          </button>
        </div>

        {showGrocery && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <h3 className="text-sm font-bold text-white">Daily Plan Grocery List</h3>
            <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs text-zinc-300">
              {groceryList.map((g, i) => (
                <li key={i}>• {g}</li>
              ))}
            </ul>
          </div>
        )}

        {allergies.length > 0 && (
          <p className="text-xs text-emerald-300">
            Hard allergen exclusions active: {allergies.join(", ")}
          </p>
        )}

        <p className="rounded-xl border border-zinc-900 bg-zinc-950 p-3 text-xs text-zinc-400">
          {notice}
        </p>

        <AdSlot
          placement="nutrition_banner"
          isPro={isPro}
          onUpgradePro={() => onOpenPaywall?.()}
        />
      </div>
    </div>
  );
}
