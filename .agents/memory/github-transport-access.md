---
name: GitHub transport access
description: Distinguishing connector credential access from the workspace's secure GitHub transport
---

Do not treat unavailable GitHub API connector credentials as proof that source cannot be pushed through workspace Git.

**Why:** The attached connector returned no usable connection, while ordinary HTTPS Git operations succeeded through Replit's secure GitHub proxy without exposing or manually supplying a token.

**How to apply:** After the user identifies and authorizes a repository, test non-interactive Git access to that exact repository before requesting another account connection. Preserve remote commits and check the source and history for credentials before uploading. Do not read or copy authentication secrets.
