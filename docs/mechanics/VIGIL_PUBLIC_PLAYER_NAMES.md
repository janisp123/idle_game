# One public name per Vigil account

A verified player explicitly claims a 3–24 character ASCII name in Account. The database reserves its lowercase spelling; repeating the same name is safe, but a different name cannot replace it. The basic English profanity filter covers common full words, a few digit substitutions, and trailing numbers. It is not full moderation. No email, login username or private profile field is published as the name.

Existing private labels are only suggestions if valid. No name is auto-claimed and no account, clan membership, or save is bulk rewritten. Clan rosters and pending requests use the account’s claimed name, never form-supplied aliases. Until someone claims a name, existing roster/application entries use a stable pseudonym; founding or applying requires the one-time claim.

The migration adds only the public-name table. Keep this in the disposable checks until a separate reviewed account-backend rollout is ready. It is intentionally not an ordinary static deployment or an implicit migration at startup.
