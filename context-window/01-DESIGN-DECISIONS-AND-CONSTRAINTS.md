# Context Window 01 — Product Rules, Confirmations & Invariants

Any agent or developer modifying this repo **must preserve** these confirmed product decisions and safety invariants:

1. **Verified Week 1 Baseline Is Authoritative:**
   - Sourced from `WhatsApp Unknown 2026-12-06 at 21.18.28` (`21.18.06 (1).jpeg` through `21.18.07 (2).jpeg`).
   - Product owner confirmed the 4 bottom-cropped rows (`Russian "V" Tuck Twists` Day 1, `The "Any Ball" BTB Pass` Day 4, `Standing Ab Twists` Day 5, `Upper Circle Crunches` Day 6) are each **30 seconds** with no hidden rows below, and paired rows represent Left/Right or Clockwise/Counter-Clockwise sets.
   - Never silently alter Week 1 exercises, order, or durations.

2. **Original Branding & Honest Outcomes:**
   - All third-party assets/claims from the UI reference screenshots (`AX`, `A6X Plus`, `6 Pack Promise`, `ATHLEAN-RX` supplement ads, and unrequested Pro paywalls on Weeks 2–8) are removed.
   - **Never guarantee a six-pack or specific body-fat percentage in 8 weeks.**

3. **Safety & Fair Personalization Invariants:**
   - Deterministic safety rules (`src/lib/safety.ts`) always run *before* ranking and cannot be overridden by any score or future ML model.
   - `<18` users are blocked from automated adult workout/calorie-deficit assignment.
   - Gender and optional somatotype (`ectomorph` / `mesomorph` / `endomorph`) are **never** used to predict capacity or prescribe workouts/diets.
   - Allergens in `DietaryPreference.allergiesJson` are **hard exclusions**, never soft preferences.
   - Never label `rules-v1.0.0` as an ML model.

4. **Community, DM & Selfie Privacy Invariants:**
   - `Learn` tab is replaced by `Community` and restricted to **enrolled** users (`isEnrolled = true`).
   - Community feed posts, reactions, and comments are **100% free and unlimited** for enrolled users.
   - Direct 1-on-1 chats enforce **`MAX_FREE_CHATS = 10`** unique conversation threads per user; the 11th triggers the upgrade/limit prompt while existing 10 stay open.
   - `UserSelfie` records default to **`isBroadcasted = false`** (private vault only) and trigger `selfie_private` notifications **exclusively to the owner**. Only explicit opt-in publishes to `community_posts` and triggers `selfie_broadcast`.
