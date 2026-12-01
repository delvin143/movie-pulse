# Movie Pulse – YouTube Movie Trends

An Expo / React Native / TypeScript Android application with local SQLite storage.
**Current delivery: functional manual-import application source, not a production-ready automatic monitor or a built APK.**

## Data-access validation comes first

Reviewed Google's official documentation:
- https://developers.google.com/search/apis/trends
- https://developers.google.com/search/blog/2025/07/trends-api

The official API is access-limited alpha. Its public documentation describes daily, weekly, monthly and yearly aggregation, with data through two days ago. These documents do not establish a generally available supported API for 4-hour/24-hour YouTube related-query discovery.

No physical Android phone or authorized API account was available for direct-device validation. No scraping, undocumented Google endpoints, CAPTCHA bypass, browser cookies, proxy service, or paid provider is used. An accessible webpage would not validate background retrieval. **Automatic monitoring is not implemented or enabled.**

## What works

- India, Worldwide, Pakistan and 24-hour/4-hour import scopes, stored separately.
- Google Trends links explicitly use `gprop=youtube`, `geo=IN/PK/empty`, and `date=now 1-d/now 4-H`.
- Import exported Related queries CSV by file picker or paste; choose Top/Rising and confirm the source property, scope, query and observation time.
- Preview conservative movie-title **candidates**, then save locally. Imported origin is user-asserted, not authenticated.
- Batch-specific relative-score / rising-percentage ranking. Breakout stays categorical, not a fabricated numeric growth value.
- Query watchlist, editable multilingual seed keywords and priorities, search/filter, history, CSV/JSON export and backup restore.
- Native SQLite (WAL, parameterized queries) stores settings, observations, keywords, logs and watchlist. Browser preview uses localStorage, not native SQLite.
- Default 30-day retention, preserving the newest successful snapshot per region/window even when stale.
- Optional local bundled import alerts for imported breakout/growth signals. Native notification taps route to the observation.
- Monitoring diagnostics, actual network connection status, setup guide and methodological disclosures.
- No app-server dependency, mandatory account, subscription, external database or notification server.

## How to use

1. Open Trends using the import screen link; confirm **YouTube Search**, region and time window.
2. Export Related queries as CSV, not the interest-over-time chart.
3. Import the file, choose matching metadata and Top/Rising, preview and confirm.
4. Repeat for each region and window independently. An import for India never populates Pakistan or Worldwide.
5. Enable optional notifications in Settings if desired. Alerts only process imports; they do not discover data.

Trends export labels can vary by locale. English `TOP`/`RISING` sections and query/value CSV columns are supported. Set the export language to English if necessary. Candidate extraction is heuristic and may miss or misidentify titles. No film metadata API is configured; original language, search language, release year and posters remain unknown. No merging of alternate spellings or identically named films is claimed.

## Android APK and rebuild status

`app.json` defines Android identity `com.moviepulse.trends`, dark appearance, necessary network/notification permissions, application icon and splash.
`eas.json` includes an internal-distribution `preview` profile with Android `buildType: apk`; `production` requests an app bundle.

**No APK has been compiled, signed, downloaded or installed.** The configuration file is not an APK. This environment's supported mobile workflow does not provide Android compilation here. A separate supported Android build environment and signing are required. Consult Expo's maintained Android APK build documentation: https://docs.expo.dev/build-reference/apk/

The source package lives within the pnpm monorepo; preserve the workspace root, lockfile and shared configuration when moving it. No paid build or API service has been enabled.

Local development: run the managed Movie Pulse preview. Source checks: from the repository root use `pnpm --filter @workspace/movie-pulse run typecheck`. Pure provider and storage-adapter tests: `node --test artifacts/movie-pulse/tests/*.test.mjs`.

## Background behavior and future provider boundary

`TrendProvider` is the modular data collection contract. Manual provider explicitly rejects `collect` and declares `supportsBackground=false`. The app schedules **no hourly job**, so there are no claims about Doze, screen-off work, boot recovery or retries. Start/Scan controls explain the restriction rather than pretending to collect.

A future authorized provider must be validated **on a physical Android device** for YouTube property, both windows and all regions before enabling a unique WorkManager / supported Expo background task with network connectivity, about 60-minute minimum interval, priority queue, bounded requests, retry/backoff and deduplicated alerts. Android can delay work; force-stop generally requires reopening. No foreground service or battery-optimization bypass is included.

## Android / Realme UI setup

- App info → Mobile data & Wi-Fi / Data usage: permit mobile data and background data. Optional unrestricted data allows work during Data Saver, if the device offers it.
- App info → Notifications: allow notifications after enabling the app switch.
- App info → Battery usage / App battery management: review background activity and battery optimization. Names vary with Realme UI and Android 16 versions; use Settings search.
- Auto-launch settings may exist in Battery or App management. These settings do not create an automatic provider or scheduler.
- No root, Accessibility Service, VPN, contacts or location permissions are required.

## Testing and known gaps

13 automated tests passed covering CSV structure, candidate extraction, scope URLs, score validation, duplicate imports, raw queries, unsupported collection, export sanitization, backup validation, adapter save/load and retention. The app typecheck passed. Android JavaScript and web exports passed; this is not Android native compilation or installation. A browser-only SQLite bundling failure was corrected using platform-selected persistence modules, and the running preview HTML and JavaScript subsequently returned HTTP 200. The rendered interface was not rechecked after that fix.

Not tested here: physical-phone internet retrieval, Android 12–16 installation, native SQLite execution, notification delivery/taps, permission denial, background screen-off/recents/boot/network recovery, Realme battery restrictions or native signing. There is no scheduler integration test because no automatic scheduler is implemented. Browser preview is not evidence of native behavior.

No official movie identity verification, automatic classification, cross-country verified film comparison, continuously normalized interest timeline, daily summary or automatic newly/consistently/declining ranking is available. Those require additional reliable data. Never infer exact YouTube search counts from relative interest.

## Costs and privacy

Manual imports have no recurring application hosting/API cost. Your usual internet charges apply. App-specific network byte accounting is not implemented. Optional external build services may charge under their own terms; none has been subscribed to. Settings/history remain on-device, except content you explicitly export/share and external links opened in your browser.
