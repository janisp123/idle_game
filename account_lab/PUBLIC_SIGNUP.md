# Public guest play and accounts

The existing isolated game service is the production host. No new service, DNS, database, payments or Caddy route is needed. The public homepage should link directly to the live game after verification; the existing Pages alpha remains a separate browser-local alpha, not this account service.

## Production activation gate

- Keep the existing private HTTPS listener, same Postgres volume and credentials, secure cookies and runtime isolation. Confirm Caddy is the only trusted forwarding hop (the app is loopback-only), and there is no second unaccounted proxy.
- Supply a dedicated, authenticated domain sender via the root-controlled app environment: VIGIL_SMTP_HOST, VIGIL_SMTP_PORT (465/587), VIGIL_SMTP_USER, VIGIL_SMTP_PASSWORD, and VIGIL_SMTP_FROM. Never put credentials in Git, chat or the deployment bundle. Use an existing provider if suitable.
- Create a dedicated Cloudflare Turnstile Managed widget restricted to the game hostname. Set VIGIL_TURNSTILE_SITE_KEY and VIGIL_TURNSTILE_SECRET in the root-controlled app environment. Verify the real signup widget on desktop and phone with a valid token, and that omitting it never creates an account or sends email. Do not initialize the widget on game, login or reset pages. Recheck the public account privacy notice for the new email and bot-check providers before opening signup.
- New app image and matching front-end must be activated together. The existing game-assets updater must not deploy backend changes. Preserve its mounts; reconcile the pinned backend baseline separately. Admit exact checked bytes. Replace only this game's app container, retain the prior image, verify health and unchanged database, and roll back only the app if verification fails. No database schema change in this candidate.
- Before directing players here, verify real production mail delivery for both email verification and password reset with a controlled inbox; then check guest play, signup, email verification, save transfer only into an empty account, sign-out, and resume the same save on another browser. Confirm guest and unverified users still cannot use the account save API.
- Enable public signup via VIGIL_PUBLIC_SIGNUP=1 only in the checked live configuration. Default remains the closed owner pilot. Do not re-seed or reset the existing database. Keep existing private test account and users' data.

Guest progress is tab-scoped; complete sign-in in the original guest tab. A verified account with an existing save keeps that save and never receives a silent guest overwrite.
