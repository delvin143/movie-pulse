# Movie Pulse – YouTube Movie Trends

Android-first Expo app for a movie-channel creator. Current mode is manual Google Trends Related queries import, with native SQLite and offline history. Read `artifacts/movie-pulse/README.md` for capabilities and explicit gaps.

## Product constraints from the user

- A real installable Android APK is the requested final outcome; a browser preview is not an APK.
- No mandatory hosting, VPS, paid API, cloud database, login, or always-on computer.
- Collect from the Android device. Google Trends must use **YouTube Search**, never substitute Web Search.
- India, Worldwide and Pakistan are independent; support only 24-hour (default priority) and 4-hour windows.
- Never fabricate movie names, trend scores, growth, monitoring or physical-device test claims.
- Automatic movie trend discovery is the primary requirement. Do not use manual import as a replacement for automatic monitoring.
- First validate a reliable, authorized automatic source. If a free source is unavailable, explain the exact technical blocker and lowest-cost alternatives before proceeding.
- Do not proceed with the APK build until automatic monitoring is functional. Do not purchase a paid API, hosting or build service without approval.
- Do not spend credits redesigning the existing interface unnecessarily. Focus on implementing and testing missing core functionality.

## Source limitation

Google's public official API documents restricted alpha and daily-or-longer aggregation. Required short-window YouTube related-query collection has not been validated. Manual imports are user-asserted, not API-verified. No automatic background job is enabled. No Android APK has been compiled or installed.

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
