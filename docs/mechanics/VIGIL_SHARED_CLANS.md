# The Long Vigil: shared clans

**VIGIL-CLANS-001:** Disposable account-lab implementation. The public game and the existing solo clan simulation are unchanged.

- The clan directory lists names and member counts. A clan’s roster shows chosen public player names and labels its leader. Neither roster nor application form exposes account email, username, or saves.
- Verified accounts can apply to one clan at a time and withdraw a pending application. Only its leader can accept or decline it. Acceptance adds the applicant to the roster. A declined applicant can reapply. Non-founders can leave.
- Clan creation is free, does not alter the save, and requires synced Fighting level 10. Clan names and public roster names use 1–24 ASCII letters or numbers. Clan names are unique regardless of case; public names are display labels, not account identifiers.
- Per-account transactions serialize membership and application writes. Applications get a new ID on reapply so an old review form cannot act on a replacement request. A database constraint prevents duplicate clan names.
- Fighting eligibility uses the account’s client-reported solo save. This is suitable only as a casual gate, not evidence for rankings, shared rewards or other competitive features. No shared economy, raids, ownership transfer, or migration of solo clan balances is included.
- Keep production routes disabled until the addition of the clan tables and the public rollout are explicitly approved. The public and pilot settings do not install the clan app.

## Verify the preview

From `account_lab/` after installing the pinned lab dependencies:

```sh
VIGIL_DISPOSABLE_ACCOUNTS=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django test vigil_clans
```

The existing disposable PostgreSQL CI also runs clan tests and checks two simultaneous leader approvals result in one membership. For a manual test, use a fresh local lab database, migrate with clan-lab settings, run only on loopback, and sign in with synthetic verified accounts. Open Account → Clans. Do not point the lab at a real user database.
