# Personalization Rules Engine & Future ML Roadmap

## 1. Current Production Engine (`rules-v1.0.0`)

CorePulse 8 **does not** currently deploy a trained machine learning model. All personalization in v1 is deterministic and rules-based:

1. **Deterministic Safety Gate (`src/lib/safety.ts`):**
   - Evaluates age pathway (`under_18` blocked from adult programme), medical/pregnancy clearance, eating-disorder history, equipment availability, pain contraindications, and low-impact preference.
   - Safety rules cannot be overridden by ranking scores.
2. **Explainable Scoring Formula (`src/lib/recommender.ts`):**
   ```
   score = goal_match (0..20)
         + ability_match (0..20)
         + equipment_match (0..15)
         + preference_match (0..15)
         + schedule_fit (0..15)
         + progression_fit (0..15)
         - repetition_penalty (0..15)
         - fatigue_penalty (0..15)
   ```
   - Gender and optional somatotype (`ectomorph` / `mesomorph` / `endomorph`) are **explicitly excluded** from scoring and safety decisions.
   - Every Shuffle recommendation writes a `Recommendation` and `RecommendationExplanation` row storing the score breakdown, excluded exercises, and applied safety rules.

## 2. Future ML Lifecycle Plan (Not Yet Implemented)

When sufficient consented data is collected:
1. **Target Definition:** Predict safe session completion (`RPE 5-8` without pain or dropout) for candidate exercise substitutions and interval durations.
2. **Consent & Data Hygiene:** Require explicit opt-in (`ConsentRecord` `future_ml_analytics`), pseudonymize user IDs, and exclude minors and sensitive photo data.
3. **User-Grouped Splits:** Split train/validation/test strictly by `userId` to prevent leakage across sessions from the same person.
4. **Cohort Fairness Evaluation:** Evaluate completion/error rates across age bands (`18-24`, `25-34`, `35-54`, `55+`), experience levels, and equipment tiers.
5. **Immutable Safety Boundary:** Keep `evaluateProgrammeEligibility` and `filterExercisesBySafety` completely outside any learned model.
6. **Monitoring & Rollback:** Track `ModelVersion`, adverse `SafetyEvent` rates, and fall back instantaneously to `rules-v1.0.0` if drift or adverse events exceed thresholds.
