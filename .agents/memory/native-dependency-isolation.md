---
name: Native dependency isolation
description: Avoid bundling native-only dependency trees into the Expo browser preview.
---

Use platform-selected modules to isolate native-only dependencies, rather than relying on a runtime platform guard around a dynamic import.

**Why:** Expo Metro traversed a guarded SQLite dynamic import during browser bundling and tried to resolve its web WASM dependency even though browser persistence used localStorage.

**How to apply:** When adding native persistence or device integrations, keep native-only import trees in native-selected modules and supply an explicit supported browser implementation. A passing native export does not prove the browser bundle resolves.
