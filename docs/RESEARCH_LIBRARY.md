# Public Browser Game Engineering Library

**Owner-approved purpose:** This repository has two parallel goals: develop our original browser-based idle RPG, and maintain a broadly useful, publicly readable collection of browser-game engineering knowledge. The library must include techniques that **we may never implement ourselves**.

## What belongs here

Original, self-contained technical explanations of mechanics and implementation patterns: algorithms, data models, architectural tradeoffs, pseudocode, testing approaches, scalability, browser performance, security and practical failure cases.

**Verifiable sourcing:** Name and link relevant external primary sources, official documentation, specifications, source files or tests when they support a claim. Identify exactly what was inspected and distinguish evidence from inference. Prefer stable versioned links. A citation is not permission to copy code or art.

**No third-party code or artwork is copied into the library.** If future actual code integration requires retaining license notices or third-party attributions, the legal requirement takes priority; either comply transparently or use independently implemented code instead. Never present copied third-party code as original.

## How Codex should consume this library

**Optional, task-specific reference only.** Approved work lives in `docs/TD_LIST.md`; `AGENTS.md` and `docs/DECISIONS.md` govern implementation. Never treat a fit tag as authorization or require Codex to read the whole library.

For technical design choices, start with the compact [Research map](RESEARCH_MAP.md); then open **only** a relevant guide. Skip library reading on unrelated tasks. For historical context, see the [original project handoff](brainstorm/ARCHITECTURE_AND_BALANCING.md#combatoffline-handoff--concise-context-for-codex-2026-11-20). Cite inspectable public evidence in technical articles; private logs can track search queries and rejected leads.

## Reading order

- [Research map](RESEARCH_MAP.md): tiny topic overview for on-demand Codex discovery; not required on routine tasks.
- [Bad examples](BAD_EXAMPLES.md): failure modes and avoidable project-specific conflicts; consult only when relevant, never as mandatory reading.
- [Useful Examples](USEFUL_EXAMPLES.md): short, generic, independent implementation patterns and tradeoffs.
- [Bulk random loot sampling](library/bulk-random-loot-sampling.md): independent and mutually exclusive reward counts, rare-event tails, RNG versioning and tests. `[OUR-GAME: NOT-FIT]` for the current coin economy. `[EVIDENCE: DESIGN-NOTE]`.
- [The Ninth Bell](library/ninth-bell.md) and [reproducible trials](library/ninth-bell-trials.md) narrow the separate game to nine professions and compare 344 compositions in three hunting districts. `[EVIDENCE: DESIGN-NOTE]`.
- [Party rotation and economy evidence](library/party-rotation-evidence.md) compares period player observations with patch records, including a ten-order MP calculation, disputed mechanics, gear and zone tradeoffs. `[EVIDENCE: DESIGN-NOTE]`.
- [Nine-character party research](library/party-resource-evidence.md) compares physical and magical attacks, support eligibility, mana upkeep and offline estimation against the current source. `[OUR-GAME: FIT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Time-safe offline simulation](library/offline-time-units-and-boundaries.md): consistent time units, exact resource-depletion boundaries, aggregate processing and proposed equivalence tests. `[OUR-GAME: FIT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Idempotent reward settlement](library/idempotent-reward-settlement.md): atomic progress cursors, retry-safe grants, concurrency control and crash recovery. `[OUR-GAME: FIT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Crash-recoverable browser saves](library/crash-recoverable-browser-saves.md): two-generation atomic commits, cross-tab revision checks, corruption recovery and eviction limits. `[OUR-GAME: ADAPT]` `[EVIDENCE: DESIGN-NOTE]`.
- [GitHub Pages artifact discovery and rerun collisions](library/github-pages-artifact-discovery-rerun.md): verified zero-artifact deploy lookup, duplicate-artifact rerun failure, recovery and release verification. `[OUR-GAME: FIT]` `[EVIDENCE: TESTED]` (failure logs; mitigation unverified). 
- [Coherent browser game releases](library/coherent-browser-game-releases.md): content-versioned assets, safe PWA updates, stale-cache recovery and save-schema compatibility. `[OUR-GAME: FIT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Combat module boundaries](library/combat-module-boundaries.md): isolated math, scheduling, encounter outcomes and reward handling. `[OUR-GAME: FIT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Offline combat estimation](library/offline-combat-estimation.md): encounter sampling, mathematical rates, replay tradeoffs and validation. `[OUR-GAME: ADAPT]` `[EVIDENCE: DESIGN-NOTE]`.
- [Article Template](library/ENTRY_TEMPLATE.md): format for longer, original technical guides.
- [Our Game Brainstorm](BRAINSTORM.md): our ideas, design directions, alternative concepts and open questions. Not a task list.
- [Decisions](DECISIONS.md): actual owner-approved decisions.
- [Active Tasks](TD_LIST.md): the sole authorized development backlog.
- [Agent Rules](../AGENTS.md): project process, approvals and constraints.

When more topics are documented, put each substantial article under `docs/library/` and link to it from this index. Keep the index readable.

## Catalog topics

This is a reference map, not a development commitment.

| Area | Research questions |
| --- | --- |
| Simulation | Pure game engines, ticks, deterministic inputs, action queues, scheduling |
| Offline systems | Event-driven time jumps, bulk processing, decades of progress, boundaries |
| Combat | Combat resolution, skill cooldowns, stat scaling, automated encounters |
| Loot and probability | Weighted drop tables, RNG testing, dice, rare outcomes and large populations |
| Economies | Currency sinks, resource balancing, inventory, crafting, trading models |
| Multiplayer | Cooperative groups, guilds, chat, matchmaking, social permissions, leader roles |
| Servers | Accounts, authorization, persistence, transactions, idempotent updates |
| Scaling | Database writes, caching, long-term snapshots, load tests, monitoring |
| Browser interfaces | Mobile layout, accessibility, images, animation tradeoffs, PWA caching |
| Retention and monetization | Session systems, subscription models, cosmetic rewards, daily mechanics |
| Operations | Deployment, releases, migrations, monitoring, moderation, security |

**Do not exclude a technique solely because it is unsuitable for our idle game.** Describe its general value first; evaluate fit separately.

## Tags

For each article or technique, use both a fit assessment and an evidence status.

**Our game's fit**
- `[OUR-GAME: FIT]` — candidate for direct adaptation into our design.
- `[OUR-GAME: ADAPT]` — useful but needs changes.
- `[OUR-GAME: NOT-FIT]` — conflicts with our intended game, yet may be valuable to other developers.
- `[OUR-GAME: UNDECIDED]` — fit not decided.

**Evidence**
- `[EVIDENCE: DESIGN-NOTE]` — explanatory design analysis, not yet reproduced or tested.
- `[EVIDENCE: PROTOTYPED]` — a small, independently authored prototype exists; link to its own file/commit.
- `[EVIDENCE: TESTED]` — tests actually executed; include commands/results and conditions.
- `[EVIDENCE: BENCHMARKED]` — performance measurements actually recorded; include hardware and dataset.

This avoids conflating a plausible design with a proven implementation. Never label work “tested” when tests weren't run.

## Negative findings and avoidable mistakes

Keep evidence-backed failure patterns in the short [Bad examples](BAD_EXAMPLES.md) catalogue. This is for **clearly explained, conditional engineering failures**, not unpopular opinions, unsupported anecdotes or a backlog of features to reject. If new research only duplicates existing documentation or reveals no actionable insight, **do not open or merge a research PR**; report that the run found no publishable addition. When a failure is already covered, improve its existing entry only if genuinely new evidence changes the guidance.

## Standard for useful technical articles

1. Explain the problem and when other browser-game developers would need the technique.
2. Provide the algorithm and the important state transitions in independently written words and original pseudocode.
3. Describe costs: time complexity, server CPU, database writes, memory, mobile bandwidth and maintenance.
4. Identify failure modes, exploits, race conditions, numerical precision and correctness issues.
5. Compare realistic alternative implementations and the circumstances in which each makes sense.
6. Include a practical test plan or reproducible results if available.
7. Tag **our-game fit**, independently of general merit.
8. Link to **our own** prototypes or verification results if they exist; include targeted citations for externally researched claims.

Good documentation should help a reader implement something correctly, not merely name a pattern.

## Research continuity (research runs only)

The short [Research queue](RESEARCH_QUEUE.md) tracks unanswered technical questions and topic rotation for scheduled research. It is **not a game backlog** and should not be read by Codex during ordinary tasks. Only new evidence changes the queue; completed questions leave the queue when their findings are indexed.

## How this library grows

A research pass can explore several approaches and consolidate the useful lessons into a self-contained article. The public result should be **original commentary**, not copied code, quoted instructions or a hidden third-party dependency. Important claims should be presented as principles or as explicitly unverified hypotheses unless independently verified in this repository.

Research never automatically authorizes gameplay code, licensing choices or a development task. The owner approves scope before implementation.

## Our game's separate design boundaries

The public game is a mobile-first, browser-local combat manager using original art. It settles absences against frozen builds, applies the current-level reward cap and uses coins for purchases. The [current decisions](DECISIONS.md#current-gameplay-decisions) specify approved behavior. The [brainstorm](BRAINSTORM.md) preserves earlier mining, crafting, queue and multiplayer ideas.

These constraints govern **our product**, not what the broader public library is allowed to teach.

## Public repository hygiene

Do not publish personal conversations, secrets, credentials, personal data, copied code or unlicensed artwork. Cite relevant public sources accurately. Keep any mandatory attribution associated with licensed third-party contributions if such contributions are ever allowed; the simplest way to avoid conflicting requirements is to use our own explanations and implementations.

**Purpose: make a genuinely useful library of how-to knowledge, while keeping our actual game's requirements and development backlog separate.**
