# Movie Pulse – YouTube Movie Trends

Android-first Expo app for a movie-channel creator. Current source includes a capped SearchApi Android monitoring trial, native SQLite and optional manual import. Read `artifacts/movie-pulse/README.md` for capabilities and explicit verification gaps.

## Product constraints from the user

- A real installable Android APK is the requested final outcome; a browser preview is not an APK.
- No mandatory hosting, VPS, paid API, cloud database, login, or always-on computer.
- Collect from the Android device. Google Trends must use **YouTube Search**, never substitute Web Search.
- India, Worldwide and Pakistan are independent; support only 24-hour (default priority) and 4-hour windows.
- Never fabricate movie names, trend scores, growth, monitoring or physical-device test claims.
- Automatic movie trend discovery is the primary requirement. Do not use manual import as a replacement for automatic monitoring.
- First validate a reliable, authorized automatic source. If a free source is unavailable, explain the exact technical blocker and lowest-cost alternatives before proceeding.
- A standalone signed test APK is now authorized so the user can personally validate monitoring on a Realme phone running Android 16. Do not postpone that test build solely because physical-device testing is pending.
- Keep the existing 24-request trial cap, native WorkManager integration, secure on-device SearchApi key entry, Scan Now and monitoring logs in the test APK. Do not purchase a paid API, hosting or build service without approval.
- Do not spend credits redesigning the existing interface unnecessarily. Focus on implementing and testing missing core functionality.

## Source limitation

Google's public official API documents restricted alpha and daily-or-longer aggregation. SearchApi passed six-scope response and YouTube-versus-Web comparison tests, not independent primary-source or physical-phone verification. Its original source links omit the YouTube property; retain provenance separately from reconstructed exploration links. Automatic Android code has a 24-attempt installation cap, secure on-device key entry and explicitly registered WorkManager-backed scheduling. Never embed the Replit investigation secret in the app. No worker is enabled by default, and no Android APK has been compiled or installed.

## Run and verify

- Managed preview: `artifacts/movie-pulse: expo`.
- App typecheck: `pnpm --filter @workspace/movie-pulse run typecheck`.
- Provider tests: `node --test artifacts/movie-pulse/tests/provider.test.mjs`.
- Use the installed Expo-compatible package versions and preserve the managed preview startup.

## Source map

- `artifacts/movie-pulse/services/`: types, SQLite storage, CSV provider/extraction and device functions.
- `artifacts/movie-pulse/context/PulseContext.tsx`: shared application state and persistence.
- `artifacts/movie-pulse/app/`: file-based screens.
- `artifacts/movie-pulse/eas.json`: requested internal Android APK configuration; not a compiled binary.
- Shared API service is unused by this application; do not add a required backend.

## Data interpretation

Rank only within one import batch. Never infer growth or ranking change from independent normalized exports. Original language/year are unknown without verified metadata. Exact repeated queries can be observation matches; do not assert film identity or merge alternate titles. Preserve the last successful snapshot per region/window during retention.
