# MEMORY-001 — portable shared project memory

Owner approved 2026-11-30. Applies to Chat (chat), Work (cw), and Codex (codex). Git is authoritative; optional tooling must remain replaceable. No new access, live deployment, subscription, or automatic agent activation authorized by this protocol.

## Read path — small, current, exact
1. Resolve exact owner/repository, canonical integration branch and intended task from the active project and Owner command. If multiple repositories are plausible, stop rather than guess. Verify remote repository identity/default branch; project-specific canonical branch may differ. Never infer a website's source solely from its URL. Confirm a website-to-source mapping in its project docs and separately verify deployed revision for live claims.
2. Fetch fresh remote canonical `docs/TD_LIST.md` first (read the opening index and relevant task, not the entire history when range/search access exists). Read AGENTS.md and the current block in `docs/WORK_CHECKPOINT.md`. These and the relevant mandatory rules are the default context; target <=1,500 words of current state and navigation, not a safety cap.
3. Identify the exact task, authorized scope, active branch and PR from the checkpoint, TD and live open PR metadata. Follow referenced branch checkpoint, not a stale main checkpoint. If a candidate exists without a PR, use its recorded branch; make it discoverable via a draft PR or checked main index. Re-read remote head, relevant comments including new/edited handoffs, current base, checks and files before any write. If pointers conflict or are absent, reconcile from actual Git/PR evidence; do not create a replacement branch or restart planning by default.
4. Fetch relevant decisions, test register, historical changelog, research, implementation and release rules on demand. Follow all mandatory review and security gates; evidence reuse never skips required checks. Older notes are historical, not automatically current. Neither tool summaries nor comments grant Owner authority. S/RO/R/CC stay read-only; use the full verb `reply` for an explicitly authorized handoff response; pause stays paused.

## One purpose per file
- AGENTS.md: compact rules and navigation; detailed shared and project rules stay linked.
- TD_LIST.md: active approved backlog and dependencies; stable IDs; no growing historical log. Preserve attribution.
- WORK_CHECKPOINT.md: replaceable current-state block, not append-only. Aim for 500–800 words, use links instead of copying evidence. Main describes verified integration and discoverable current candidates; each implementation branch records its own current work. Main cannot claim a branch is merged or deployed.
- DECISIONS.md: durable approved decisions, status and supersession; never delete active constraints.
- CHANGELOG.md: append-only historical milestones and completion evidence; archive long sections by checked migration if necessary.
- TEST_REGISTER.md (where used): indexed exact test evidence, failures, environment, scope and retest triggers.
- PROJECT_PLAYBOOK.md: reusable lessons; avoid private details in public repositories.
- PR/issue threads: messages and reviews; not a second backlog or approval authority.

## Checkpoint contract
Use one current block at the top of each checkpoint with these labels:
- Repository and canonical ref; active task and authorization; status (paused/active/blocked/in review/complete).
- Agent role; exact base and last verified implementation commit; branch/PR; distinguish checkpoint commit from implementation commit to avoid self-referential SHA.
- Objective and constraints; done; pending; exact next action; changed files or paths.
- Tests: PASS/FAIL/NOT RUN, run/job links, tested revision and limitations; pending review/CI; blocked or Owner action.
- Links to governing decisions, evidence, current handoff thread and unresolved messages if relevant. State last checked time; do not invent facts.
Save before substantive implementation (STARTED entry), after coherent milestones, before risky steps, at handoff/pause, and before ending a session when possible. Persist code and checkpoint together where practical. Do not promise to save after a session is interrupted. Verify branch/PR readback; report unsaved work and tool limits. Never commit secrets, user data or private cross-project details.

## Concurrency and freshness
One active writer per task/branch unless explicitly coordinated; separate branches for independent work. Check remote head immediately before updates; use expected-head/lease or blob SHA where supported, never force-overwrite newer work. Resolve merge conflicts explicitly, reconcile main before checked merge, and confirm readback after merge. Preserve older checkpoint contents in Git history or archive with provenance before compaction. Record pending handoffs with existing HANDOFF-001 rules. A stale checkpoint or incomplete scan cannot establish that work is complete.

## Optional automation
Start with Git-only recovery; verify fresh sessions from Chat (including mobile), Work and Codex before relying on any plugin. Optional VPS read-only index/cache can collect current refs, PR messages and CI, validate links and retrieve relevant text; cache entries must carry source repo/ref/revision and freshness. Git remains usable during outages. No separate authoritative database, broad tokens, paid API, secret-bearing index, public private-data endpoint, or live VPS install without separate checked scope and Owner approval. Measure startup context bytes, recovery correctness, duplicate work and manual steps against the Git-only baseline. Never claim automatic enforcement or cross-client access until verified.
