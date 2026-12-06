# The Long Vigil: shared clans

**VIGIL-CLANS-001:** Owner-approved 2026-12-06. Prototype only; not enabled on the public server. Baseline `5999b156cd7c302be0c8b092ebeb4ba7e2b379b5`. The current single-player clan simulation remains separate.

- Verified accounts can find clans, join one open clan at a time, and leave as a non-founder. Any verified member may join; only creating a clan requires Fighting level 10 in the signed-in account's synced save.
- Founding a clan costs no coins, keeps the save unchanged and gives the founder the first membership. Names are 1–24 ASCII letters/digits, without spaces, underscores or other punctuation, and unique regardless of case.
- A database constraint and account-level transaction serialize duplicate names and membership writes. Directory shows clan name and count, no emails, save details or player list. Public URL settings do not install the clan app.
- Current Fighting level comes from the owner's authenticated but client-reported solo save. This is sufficient to prototype an eligibility screen, not proof of legitimate progression for public ranked systems. Do not treat this as a secure competitive gate or enable shared money, rewards or raids based on this field. Do not transfer or pool legacy local clan balances. Read-only inspection has not established a trusted server progression source.
- Production still needs an authoritative eligibility decision, PostgreSQL fixture verification for concurrent creation/join, and explicit approval of the additive tables and public enablement. Founder transfer, invitations, clan combat and the real shared treasury are out of this first slice.

## Reproduce the preview

From `account_lab/`, with its existing pinned dependencies installed:
```sh
VIGIL_DISPOSABLE_ACCOUNTS=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django test vigil_clans
```
For a manual preview, use a new disposable SQLite database, migrate with the same lab settings, start only on loopback, and sign in with a synthetic verified account. The account menu then links to Clans. Do not point these settings at any real user database.

Verified locally with Django 5.2.20 and disposable SQLite: 6/6 account tests passed (including the disabled public route and no save/coin mutation). Playwright/Chromium exercised real separate desktop and 390 px phone sign-ins: a level-10 account created AshVigil7, a level-9 account could not create but joined and left, both saw the correct membership count, and the phone layout fit without horizontal overflow. No production connections were used.
