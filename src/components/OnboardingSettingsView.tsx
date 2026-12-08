"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, Crown, Download, ShieldAlert, Trash2 } from "lucide-react";

interface OnboardingSettingsViewProps {
  isPro?: boolean;
  onBackHome: () => void;
  onProfileUpdated: () => Promise<void>;
  onLoggedOut: () => void;
  onOpenPaywall?: () => void;
}

export function OnboardingSettingsView({
  isPro = false,
  onBackHome,
  onProfileUpdated,
  onLoggedOut,
  onOpenPaywall,
}: OnboardingSettingsViewProps) {
  const [displayName, setDisplayName] = useState("");
  const [ageBand, setAgeBand] = useState("25-34");
  const [sexForCalc, setSexForCalc] = useState("prefer_not_to_say");
  const [genderPronouns, setGenderPronouns] = useState("prefer_not_to_say");
  const [trainingExperience, setTrainingExperience] = useState("beginner");
  const [unitSystem, setUnitSystem] = useState("metric");
  const [somatotypeOptional, setSomatotypeOptional] = useState("");
  const [goals, setGoals] = useState<string[]>(["core_strength"]);
  const [isUnder18, setIsUnder18] = useState(false);
  const [hasPainOrInjury, setHasPainOrInjury] = useState(false);
  const [painAreas, setPainAreas] = useState<string[]>([]);
  const [lowImpactOnly, setLowImpactOnly] = useState(false);
  const [hasCardioOrMedFlags, setHasCardioOrMedFlags] = useState(false);
  const [pregnancyOrPostpartum, setPregnancyOrPostpartum] = useState(false);
  const [eatingDisorderHistory, setEatingDisorderHistory] = useState(false);
  const [clinicianCleared, setClinicianCleared] = useState(false);
  const [dietaryPattern, setDietaryPattern] = useState("omnivore");
  const [allergiesText, setAllergiesText] = useState("");
  const [equipment, setEquipment] = useState<string[]>(["bodyweight"]);
  const [healthSyncEnabled, setHealthSyncEnabled] = useState(false);
  const [futureMlConsent, setFutureMlConsent] = useState(false);
  const [dmUsed, setDmUsed] = useState(0);
  const [dmMax, setDmMax] = useState(10);
  const [serverPro, setServerPro] = useState(isPro);

  // Recovery check-in
  const [sleepHours, setSleepHours] = useState(7);
  const [sorenessLevel, setSorenessLevel] = useState(2);
  const [fatigueLevel, setFatigueLevel] = useState(2);
  const [readinessScore, setReadinessScore] = useState(4);
  const [recoveryMsg, setRecoveryMsg] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/onboarding");
      if (!res.ok) return;
      const data = await res.json();
      const p = data.profile;
      if (!p) return;
      setDisplayName(p.displayName ?? "");
      setAgeBand(p.ageBand ?? "25-34");
      setSexForCalc(p.sexForCalculation ?? "prefer_not_to_say");
      setGenderPronouns(p.genderPronouns ?? "prefer_not_to_say");
      setTrainingExperience(p.trainingExperience ?? "beginner");
      setUnitSystem(p.unitSystem ?? "metric");
      setSomatotypeOptional(p.somatotypeOptional ?? "");
      setGoals(p.goals?.map((g: { goalType: string }) => g.goalType) ?? ["core_strength"]);
      setHealthSyncEnabled(Boolean(p.healthSyncEnabled));
      setServerPro(Boolean(p.isPro || p.hasProDmUpgrade || isPro));
      const mlRec = Array.isArray(p.consentRecords)
        ? p.consentRecords.find((c: { consentType: string }) => c.consentType === "future_ml_analytics")
        : null;
      setFutureMlConsent(Boolean(mlRec?.granted));

      fetch("/api/chats")
        .then((r) => (r.ok ? r.json() : null))
        .then((cd) => {
          if (cd?.quota) {
            setDmUsed(cd.quota.usedChats ?? 0);
            setDmMax(cd.quota.maxFreeChats ?? 10);
          }
        })
        .catch(() => undefined);
      if (p.healthScreening) {
        setIsUnder18(Boolean(p.healthScreening.isUnder18));
        setHasPainOrInjury(Boolean(p.healthScreening.hasPainOrInjury));
        setPainAreas(p.healthScreening.painAreas ?? []);
        setLowImpactOnly((p.healthScreening.movementsToAvoid ?? []).includes("high_impact"));
        setHasCardioOrMedFlags(Boolean(p.healthScreening.hasCardioOrMedFlags));
        setPregnancyOrPostpartum(Boolean(p.healthScreening.pregnancyOrPostpartum));
        setEatingDisorderHistory(Boolean(p.healthScreening.eatingDisorderHistory));
        setClinicianCleared(Boolean(p.healthScreening.clinicianCleared));
      }
      if (p.dietaryPreference) {
        setDietaryPattern(p.dietaryPreference.dietaryPattern ?? "omnivore");
        setAllergiesText((p.dietaryPreference.allergies ?? []).join(", "));
      }
      if (Array.isArray(p.equipment)) {
        setEquipment(
          p.equipment
            .filter((e: { available: boolean }) => e.available)
            .map((e: { equipmentKey: string }) => e.equipmentKey)
        );
      }
    }
    load();
  }, []);

  function toggleItem(list: string[], setList: (v: string[]) => void, value: string) {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg(null);
    const allergies = allergiesText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const res = await fetch("/api/onboarding", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        ageBand,
        sexForCalculation: sexForCalc,
        genderPronouns,
        trainingExperience,
        unitSystem,
        somatotypeOptional: somatotypeOptional || null,
        goals,
        availableEquipment: equipment,
        healthScreening: {
          isUnder18: isUnder18 || ageBand === "under_18",
          hasPainOrInjury,
          painAreas,
          movementsToAvoid: lowImpactOnly ? ["high_impact"] : [],
          hasCardioOrMedFlags,
          pregnancyOrPostpartum,
          eatingDisorderHistory,
          clinicianCleared,
        },
        dietaryPreference: {
          dietaryPattern,
          allergies,
        },
        healthSyncEnabled,
        futureMlConsent,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setSaveMsg(
        data.eligibility?.allowed
          ? "Profile saved & safety screening passed."
          : `Saved — Safety Gate Active: ${data.eligibility?.headline}`
      );
      await onProfileUpdated();
    }
  }

  async function handleRecoverySubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sleepHours, sorenessLevel, fatigueLevel, readinessScore }),
    });
    const data = await res.json();
    if (res.ok) {
      setRecoveryMsg(data.recommendation);
      await onProfileUpdated();
    }
  }

  async function handleExportData() {
    const res = await fetch("/api/privacy");
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "corepulse-my-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Permanently delete your account and all workout, meal, and photo records?")) {
      return;
    }
    const res = await fetch("/api/privacy", { method: "DELETE" });
    if (res.ok) {
      onLoggedOut();
    }
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-24 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
        <button
          onClick={onBackHome}
          className="flex items-center gap-1 text-sm font-semibold text-[#E10600] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Home
        </button>
        <h1 className="text-base font-bold text-white">Profile, Safety & Settings</h1>
        <div className="w-12" />
      </header>

      <div className="space-y-6 p-4 pb-24">
        {/* Subscription, DM Quota & Health Sync Alignment Card */}
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Membership Status
              </p>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    serverPro || isPro
                      ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                      : "bg-zinc-900 text-zinc-200 border border-zinc-700"
                  }`}
                >
                  <Crown className="h-3.5 w-3.5 text-[#E10600]" />
                  {serverPro || isPro ? "CorePulse Pro — ₹99/mo" : "Free Tier (Weeks 1–4 + Ads)"}
                </span>
              </div>
            </div>
            {!(serverPro || isPro) && onOpenPaywall && (
              <button
                type="button"
                onClick={onOpenPaywall}
                className="rounded-xl bg-[#E10600] px-3 py-2 text-xs font-bold text-white hover:bg-[#ff1e17]"
              >
                Go Ad-Free • ₹99/mo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-zinc-400">1-on-1 DM Quota</p>
              <p className="mt-0.5 font-bold text-white">
                {serverPro || isPro
                  ? "Unlimited Pro DMs"
                  : `${dmUsed} / ${dmMax} Free DMs used`}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <div>
                <p className="font-semibold text-white">Health Connect / Kit Sync</p>
                <p className="text-[10px] text-zinc-400">Manual step log ready; native sync in EAS</p>
              </div>
              <input
                type="checkbox"
                checked={healthSyncEnabled}
                onChange={async (e) => {
                  const next = e.target.checked;
                  setHealthSyncEnabled(next);
                  await fetch("/api/auth", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ healthSyncEnabled: next }),
                  });
                }}
                className="h-4 w-4 accent-[#E10600]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
            <input
              type="checkbox"
              disabled={isUnder18 || ageBand === "under_18"}
              checked={!(isUnder18 || ageBand === "under_18") && futureMlConsent}
              onChange={(e) => setFutureMlConsent(e.target.checked)}
              className="mt-0.5 accent-[#E10600]"
            />
            <span>
              <strong>Future Research & Adaptive Analytics Opt-In (Phase 2 Hook):</strong> Store
              pseudonymized workout completion/RPE logs only (minors and Selfie Vault photos are
              always excluded).
            </span>
          </label>
        </div>

        {/* Recovery Check-In */}
        <form
          onSubmit={handleRecoverySubmit}
          className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4"
        >
          <h2 className="text-sm font-bold text-white">Daily Recovery Check-In</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Sleep (hours)
              <input
                type="number"
                step="0.5"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
            <label>
              Readiness (1=low, 5=high)
              <input
                type="number"
                min={1}
                max={5}
                value={readinessScore}
                onChange={(e) => setReadinessScore(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
            <label>
              Soreness (1–5)
              <input
                type="number"
                min={1}
                max={5}
                value={sorenessLevel}
                onChange={(e) => setSorenessLevel(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
            <label>
              Fatigue (1–5)
              <input
                type="number"
                min={1}
                max={5}
                value={fatigueLevel}
                onChange={(e) => setFatigueLevel(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-zinc-800 py-2.5 text-xs font-bold text-white hover:bg-zinc-700"
          >
            Save Recovery Check-In
          </button>
          {recoveryMsg && <p className="text-xs text-emerald-300">{recoveryMsg}</p>}
        </form>

        {/* Onboarding & Safety Screening Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121214] p-4"
        >
          <h2 className="text-sm font-bold text-white">Onboarding & Safety Screening</h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Display Name
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
            <label>
              Age Band (Safety Rule)
              <select
                value={ageBand}
                onChange={(e) => {
                  setAgeBand(e.target.value);
                  setIsUnder18(e.target.value === "under_18");
                }}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="under_18">Under 18</option>
                <option value="18-24">18–24</option>
                <option value="25-34">25–34</option>
                <option value="35-44">35–44</option>
                <option value="45-54">45–54</option>
                <option value="55-64">55–64</option>
                <option value="65+">65+</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Training Experience
              <select
                value={trainingExperience}
                onChange={(e) => setTrainingExperience(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="beginner">Beginner (new or few times/mo)</option>
                <option value="intermediate">Intermediate (consistent 2–4x/wk)</option>
                <option value="advanced">Advanced (strong movement control)</option>
              </select>
            </label>
            <label>
              Units
              <select
                value={unitSystem}
                onChange={(e) => setUnitSystem(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="metric">Metric (kg / cm)</option>
                <option value="imperial">Imperial (lb / in)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Gender / Pronouns (Optional)
              <select
                value={genderPronouns}
                onChange={(e) => setGenderPronouns(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="she_her">She / Her</option>
                <option value="he_him">He / Him</option>
                <option value="they_them">They / Them</option>
              </select>
            </label>
            <label>
              Sex (Optional — calc only)
              <select
                value={sexForCalc}
                onChange={(e) => setSexForCalc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </label>
          </div>

          <div className="text-xs">
            <label className="block">
              Optional Body Self-Description (Does NOT dictate workouts or diet)
              <select
                value={somatotypeOptional}
                onChange={(e) => setSomatotypeOptional(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="">Not specified</option>
                <option value="ectomorph">Ectomorph</option>
                <option value="mesomorph">Mesomorph</option>
                <option value="endomorph">Endomorph</option>
              </select>
            </label>
            <p className="mt-1 text-[11px] text-zinc-400">
              Body shape is diverse and does not determine your training potential or prescribe a
              fixed diet.
            </p>
          </div>

          {/* Health Screening */}
          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              <span>Health & Movement Safety Screening</span>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasPainOrInjury}
                onChange={(e) => setHasPainOrInjury(e.target.checked)}
                className="accent-[#E10600]"
              />
              I have current pain, injury, or movement limitations
            </label>
            {hasPainOrInjury && (
              <div className="flex flex-wrap gap-1.5 pl-5">
                {["low_back", "neck", "shoulder", "wrist", "knee"].map((area) => (
                  <button
                    type="button"
                    key={area}
                    onClick={() => toggleItem(painAreas, setPainAreas, area)}
                    className={`rounded-full px-2.5 py-1 text-[11px] capitalize ${
                      painAreas.includes(area)
                        ? "bg-[#E10600] text-white"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {area.replace("_", " ")}
                  </button>
                ))}
              </div>
            )}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lowImpactOnly}
                onChange={(e) => setLowImpactOnly(e.target.checked)}
                className="accent-[#E10600]"
              />
              Prefer strictly low-impact movements only
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasCardioOrMedFlags}
                onChange={(e) => setHasCardioOrMedFlags(e.target.checked)}
                className="accent-[#E10600]"
              />
              Relevant cardiovascular, dizziness, or medical condition
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={pregnancyOrPostpartum}
                onChange={(e) => setPregnancyOrPostpartum(e.target.checked)}
                className="accent-[#E10600]"
              />
              Pregnancy or postpartum considerations
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={eatingDisorderHistory}
                onChange={(e) => setEatingDisorderHistory(e.target.checked)}
                className="accent-[#E10600]"
              />
              History of disordered eating (locks calorie-free balanced meal mode)
            </label>
            {(hasCardioOrMedFlags || pregnancyOrPostpartum) && (
              <label className="flex items-center gap-2 font-semibold text-emerald-300">
                <input
                  type="checkbox"
                  checked={clinicianCleared}
                  onChange={(e) => setClinicianCleared(e.target.checked)}
                  className="accent-emerald-500"
                />
                I have obtained qualified clinician clearance to exercise
              </label>
            )}
          </div>

          {/* Dietary Preferences */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label>
              Dietary Pattern
              <select
                value={dietaryPattern}
                onChange={(e) => setDietaryPattern(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              >
                <option value="omnivore">Omnivore</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="pescatarian">Pescatarian</option>
              </select>
            </label>
            <label>
              Allergens (Hard Exclusions)
              <input
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="e.g. dairy, nuts, fish, gluten"
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-2.5 py-2 text-white"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#E10600] py-3 text-sm font-bold text-white hover:bg-[#ff1e17]"
          >
            Save Profile & Re-Check Safety
          </button>

          {saveMsg && (
            <p className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-emerald-300">
              {saveMsg}
            </p>
          )}
        </form>

        {/* Programme, Data Export & Account Controls */}
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4">
          <h2 className="text-sm font-bold text-white">Privacy, Programme & Data Controls</h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportData}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-900"
            >
              <Download className="h-4 w-4" /> Export My Data (JSON)
            </button>
            <button
              onClick={async () => {
                await fetch("/api/programme", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "reset_cycle" }),
                });
                await onProfileUpdated();
                setSaveMsg("8-week cycle reset to baseline.");
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-900"
            >
              Restart 8-Week Programme
            </button>
            <button
              onClick={async () => {
                await fetch("/api/auth", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "logout" }),
                });
                onLoggedOut();
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-900"
            >
              Sign Out
            </button>
          </div>
          <button
            onClick={handleDeleteAccount}
            className="flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" /> Delete Account & All Personal Data
          </button>
        </div>
      </div>
    </div>
  );
}
