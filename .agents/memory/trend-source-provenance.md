---
name: Trend source provenance
description: Third-party Trends response links can omit the requested YouTube property.
---

Do not treat a third-party response's echoed `gprop=youtube` as independent proof that the underlying collection used YouTube Search.

**Why:** SearchApi returned related-query links with the correct region and time window but without the YouTube property. A default-property source link can mislead users even when request metadata looks correct.

**How to apply:** Check source URLs and collection evidence separately from parameter echoes. Preserve original provider provenance, and explicitly include the intended YouTube property in user-facing exploration links without claiming the reconstructed link independently verifies the response.
