# Movie Pulse – Android trend-monitoring trial

Expo / React Native / TypeScript with native local SQLite storage.
**Current delivery: trial-capped automatic Android integration source.
Not a physically verified monitor and not a compiled APK.**

## Source investigation

Google's official Trends API is access-limited; its public documentation does
not establish the required public 4h/24h YouTube related-query API:

- https://developers.google.com/search/apis/trends
- https://developers.google.com/search/blog/2025/07/trends-api

SearchApi is a third-party collection service, not an official Google API.
Google authorization, licensing and independent primary-source accuracy have
not been established. The app does not implement restriction/CAPTCHA bypasses.
SearchApi collects from Google on its servers; Android talks directly to
SearchApi over the phone's connection. This is not direct phone-to-Google collection.

Eighteen explicitly authorized investigation requests were attempted:
six initial YouTube scopes, then twelve paired YouTube-versus-Web calls.
All returned HTTP 200. Top and Rising datasets differed in every comparison
pair, supporting property separation without independently proving correctness.
No further live requests were used to implement this integration.

Provider source links omit `gprop=youtube`. Original links are retained as
provenance, while clearly labeled reconstructed exploration links include the
intended seed, property, region and window. Echoed parameters alone are not proof.

## Device integration

- Android-only direct HTTPS calls with `engine=google_trends`,
  `data_type=RELATED_QUERIES`, `gprop=youtube`, IN/empty/PK geography and
  `now 1-d` / `now 4-H` time ranges.
- Strict validation of returned seed/property/region/window parameters.
- Top and Rising arrays are combined by exact normalized query within the
  same scope. Breakout remains categorical, never an invented numeric growth.
- Conservative candidate-title extraction; no verified film identity,
  release year or original-language claims. Original-script seeds are supported,
  but coverage of every regional language is not established.
- Provider Top positions are retained; Rising-only rows get no fabricated
  combined popularity rank or inferred growth between independent batches.
- Results, actual request logs, keywords, settings and watchlist stay in SQLite.
- App state uses transactional read-modify-write for UI and headless updates.
  Returning to the app reloads persisted background results.
- Manual CSV import remains optional, not a replacement for automatic collection.

## Safe trial budget

The Android Monitor screen accepts a user-entered key into `expo-secure-store`.
No key is bundled, exported, placed in public environment variables or copied
from Replit Secrets into the app. The Replit investigation key is not an APK key.
Android secure-storage backup exclusions are handled by the Expo plugin.

There is a **24-attempt lifetime cap on this installation**, shared by
foreground and background collection. It is not a provider account balance.
The ledger is separate from user history and settings backups: changing keys,
restoring an app backup or clearing history cannot reset it. Reinstallation,
Android app-data clearing or OS backup behavior can remove local safeguards;
users must also check provider quotas. The app cannot inspect whether a
user-supplied account has a paid plan.

Each cycle uses one enabled seed, ordered by configured priority, and rotates
to the next seed on the next cycle. Selected regions' 24h scopes precede 4h
scopes: normally up to six requests per cycle. The cap therefore permits at
most four complete three-region cycles, not all seeds every hour.

Budget is persisted **before** a request attempt. Errors and timeouts count,
without refunds. A persistent expiring lease blocks overlapping foreground/
background cycles. HTTP 401/402/403/429 pause monitoring immediately. Other
errors are logged without immediate retries; later scheduled cycles may run
only while enabled and below the cap. A partial failure does not erase earlier
successful results. No subscriptions, deposits or plan upgrades are initiated.

The free trial is not a sustainable full monitoring plan. One seed across six
scopes hourly is 4,320 requests in a 30-day month, before extra calls.

## Native background behavior

`background.native.ts` defines the task at module scope and is imported by the
root layout, including headless startup. Start explicitly registers
`expo-background-task` with `minimumInterval: 60`; no app JS interval pretends
to monitor in the background.

The installed Android module uses native WorkManager, unique work and a
`NetworkType.CONNECTED` constraint, allowing both mobile data and Wi-Fi.
WorkManager persists its work and supports reboot restoration; the app also
reconciles saved enabled/registered state on startup. Runtime limitations
are reported rather than simulated. Background work is Android-only.

Android controls actual timing. Doze, OEM restrictions, Data Saver and
force-stop can delay/prevent work. Reopen after force-stop. Explicit Pause,
quota/access failures and the local cap prevent new reservations. An already
sent request may finish. No foreground service or battery bypass is used.

Optional local alerts require permission and the user's alerts setting.
Candidates qualify on Breakout, configured rising-growth threshold or provider
Top index >=75. Notifications bundle per scope and deduplicate query/region/
window for 24h using a persistent claim, with claims released on scheduling
failure. This is at-most-once protection, not a guarantee of OS delivery; process
death between claiming and scheduling can suppress that alert.
Taps route to the stored observation.

## Device controls

1. On Android, save a free SearchApi key in Monitor. No request is sent by saving.
2. Review selected regions in Settings and enabled/priority seeds in Keywords.
3. Scan now explicitly sends a capped cycle. Start hourly registers native work
   without immediately requesting provider data.
4. Enable local alerts and grant Android 13+ notification permission.
5. Inspect actual attempted-request count, success/error history and scheduler
   registration in Monitor. Registration is not evidence of actual execution.
6. Pause or remove the key to stop new collection.

For Realme/Android 16, review Mobile data & Wi-Fi/background data, Data Saver,
battery background activity and any auto-launch controls. Names vary by device.
No root, Accessibility Service, VPN, contacts or location permission is required.

Browser preview preserves the UI and optional imports, but cannot save a key,
collect automatically or simulate Android WorkManager.

## Verification

Offline tests use explicit fixtures and mocked native bridges, not fake app data:

```text
pnpm --filter @workspace/movie-pulse run typecheck
node --test artifacts/movie-pulse/tests/*.test.mjs
```

They cover parsing, scope rejection, categorical Breakout, no-data behavior,
priority/rotation, cap accounting, concurrency, pause, access/quota errors,
credential redaction, persistence merging, backup validation, native task
registration/reconciliation, and notification permission/dedup/failure logic.

JavaScript exports and browser screenshots are not Android native compilation
or physical tests. Still required: actual Android SQLite and secure storage,
mobile-data/Wi-Fi retrieval, notification delivery/taps and denial, screen-off
and recents behavior, actual hourly execution, reboot recovery and Realme/Android
16 battery restrictions. No physical device was available in this environment.

## Standalone test APK authorized

Package identity remains `com.moviepulse.trends`. Static `app.json` includes
network, notification, wake-lock and boot permissions plus the Expo native
plugins. Existing `eas.json` includes an internal-distribution APK profile.

The user has authorized a signed standalone APK specifically to test on a
Realme smartphone running Android 16. Physical-device testing is not a
prerequisite for this test build: the APK is needed to perform that testing.
The preview profile explicitly disables the development client, produces an
internal-distribution APK and uses remote signing credentials. The GitHub
build image is explicitly configured. Do not substitute the production AAB profile.

**No APK has been built, signed or installed yet.** The connected Expo build
service requires an identified Expo project, a linked GitHub repository with
the current monorepo source, and available Android signing credentials.
Do not claim a successful build until an actual native build finishes and its
APK download artifact is available. No paid API, hosting or build service may
be purchased without user approval.
