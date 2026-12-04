# Closed VPS pilot candidate

This is a draft package for one synthetic owner account. It is not a public release. The browser game is unchanged. The account flow does not enroll players, send mail, or import Pages saves.

The container listens only on the host loopback at port 18085. A verified Caddy HTTPS route for idlegame.paegle.dev must overwrite X-Forwarded-Proto with https and forward to that listener. Do not expose the container directly. PostgreSQL uses only the pilot's internal Compose network and its own persistent volume. The app role can manage only objects in its own schema, and is not the database bootstrap administrator.

Use externally managed, root-readable files named database.env and app.env in the separately approved configuration directory. The DB entry contains an independent admin POSTGRES_PASSWORD and VIGIL_DB_PASSWORD; the app entry contains that same app-role password and a different VIGIL_PILOT_SECRET. Generate both database passwords as at least 48 hex characters, and the application secret independently. Never store or print these values in Git, build logs, or CI artifacts. Do not reset the volume to rotate a password; initial SQL runs only on an empty volume.

The pilot is not ready merely because the package builds. Verify host capacity and port ownership, check the exact Caddy diff before any approved reload, and stage migrations and one synthetic owner account before exposing the route. Do not enable public signup or reset mail. Withdrawal removes only the pilot hostname and stops its services while preserving the dedicated data volume. No shared-stack restart or Docker volume pruning.

Disposable CI verifies package behavior using temporary generated secrets and a loopback proxy simulation. Only the real-device trial can validate the actual VPS origin and certificate.
