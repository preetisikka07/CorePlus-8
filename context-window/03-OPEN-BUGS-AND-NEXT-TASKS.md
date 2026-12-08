# Context Window 03 — Known Technical Debt & Immediate Next Tasks

Honest inventory of current shortcuts/debt observed in the codebase as of 2026-12-07:

1. **ESLint Non-Interactive Config Missing:**
   - Running `npm run lint` triggers Next.js interactive ESLint setup prompt because `.eslintrc.json` and `eslint` are not configured yet.
   - Action: Add `eslint` + `eslint-config-next` + `.eslintrc.json`.
2. **Unused DevDependencies (`vitest`, `@vitejs/plugin-react`):**
   - `package.json` still lists `vitest` and `@vitejs/plugin-react`, while `npm test` uses `tsx --test tests/*.test.ts` (because Windows Application Control blocked `@rollup/rollup-win32-x64-msvc.node`).
3. **PostgreSQL & Cloud Storage Staging Only:**
   - Local environment lacks PostgreSQL, S3/R2 buckets, Razorpay/RevenueCat live keys, and Expo push access tokens. Local SQLite (`prisma/dev.db`), local disk (`uploads/`), and sandbox Pro DM unlock run cleanly in dev; deploy with `prisma/schema.postgresql.prisma` and populate `.env` secrets for production.
4. **Mobile Full Offline Mutation Queue:**
   - `mobile/src/lib/api-client.ts` includes `SecureStore` Bearer auth, `registerExpoPushTokenWithBackend`, and `cacheWeekOfflineManifest`. Expanding all local `AsyncStorage` mutations in `MainApp.tsx` to automatically replay against `/api/*` when switching to a cloud server is clean follow-up work.
5. **Exercise Video Assets:**
   - `Exercise` supports `demoMediaUrl` and `mistakeMediaUrl`, currently rendered via interactive SVG/diagram + mistake cue comparisons until studio MP4/Lottie clips are hosted.
6. **Expo Go vs. Standalone EAS Store Builds:**
   - `mobile/` is configured and verified for **Expo Go** (`expo ~58.1.1`). Native background Apple Health / Health Connect sync and App Store / Play Store distribution require EAS Build (`eas.json`).
