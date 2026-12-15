---
updated: 2026-12-15
branch: fix/production-practice
session_name: production-practice
---

# JS Questions Lab handoff

## Goal

Make each practice session useful without an account. Let learners predict an answer,
run the snippet, understand the order of events, and return to questions they missed.
Check correctness before expanding the catalog or adding a new runtime. Measure repeat
success on previously missed questions, review completion and seven-day return.

## Active work

Continue from the root checkout on `fix/production-practice`, based on `origin/dev`
at `66047dc`. The local `dev` branch was behind. Target `dev` for review and follow
the promotion workflow. The last checked release was v0.1.7. This work is local.

- Adopted `feat/agent-readiness` at `fd5b81a`, including the existing JS Questions Lab
  name, current .in host, public API routing and Markdown negotiation. The alternate
  FrontendReady name is still an experiment.
- Guarded retired domains and production placeholder credentials. Local guest builds
  still serve practice and machine-readable endpoints and deny dashboard requests.
- Restored classic-script globals, explicit strict mode and synchronous boundaries.
  Kept top-level await in an async wrapper. Replay orders events by sequence and
  unwinds recursive frames independently. Both replay views track tasks using
  their registration IDs. Cancellation removes the pending item, and each
  interval tick has its own ID. Promise callback enqueue is observed at dispatch.
- Keep navigation summaries in the page. Load search text per locale on quick search
  or a text filter, with retry and deduplication. Wait for matches before navigating
  a filtered set. Removed unconditional neighbor prefetch and blanket content tracing.
  The library shares one discovery array between results and recommendations.
- Static HTML now includes the highlighted question source. The interactive view
  reuses it and leaves Monaco to editing and debugging. The library and marketing
  loading screens are scoped to their route groups so they cannot hide the
  question when scripts are delayed or disabled. The URL paths are unchanged.

## Release and integration order

1. **Resolve production auth first.** The live .in site referenced Clerk JavaScript
   on `clerk.jsquestionslab.kitsunelabs.xyz`, a domain reported as no longer owned.
   Verify the controlled Clerk domain, DNS, TLS, redirect URLs and deployment keys.
   Check rendered script hosts, guest practice, sign-in, sign-out, dashboard protection
   and sync on staging. The public question page still referenced the retired
   host on December 15. Reproduce the reported stale-cookie redirect with an
   isolated staging session. A build guard cannot change an existing deployment.
   Compare #87 against the integrated .in edits before retiring it.
2. **Finish the worker and replay review.** The worker API restrictions from #81
   are included. Only the worker directive of its CSP is active. Reconcile custom
   Clerk origins and Monaco in staging before adopting a broader policy.
   Investigate async suspension, accurate Promise queue timing, variable capture
   and the current placeholder for the value of `this` in the scope inspector.
   Extend the three corpus regressions to runnable questions with verifiable answers.
3. **Protect learner progress.** Review #80 then #82, #83 and #84 together.
   At triage #80 had 17 unresolved discussions. Check which later commits address
   each finding. The stacked heads lacked full project CI. Run it on each candidate
   against dev before promotion. Rehearsing #80 and #84 separately at `0374c24`
   showed four conflicts each. Keep the current handoff and static preview in
   place of the old detail loading screen. In `apps/web/proxy.ts` and
   `apps/web/components/ide/question-ide-client.tsx`, preserve Markdown and
   guest routing, filtered navigation, visible snippets and progress writes.
   The separately preserved practice UX also touches the library page, now
   at `apps/web/app/[locale]/(app)/questions/(library)/page.tsx`.
   Recheck server-owned XP, clocks, guest-merge idempotency and weekly totals.
4. **Bring back focused practice UX.** Review the preserved dashboard and next
   practice card separately. Measure answer-to-review completion and errors on
   subsequent attempts. Review the header, console and shortcuts at 1280×800
   and narrow widths. Keep the prediction step until a separate explore mode
   can avoid awarding progress for unassisted recall after seeing the answer.
   Compare HTML, RSC, LCP and INP on the same staging setup.
5. **Migrate with parity.** Supabase remains active. Compare the stack's root
   Convex code with the preserved web implementation. Reconcile SRS shapes
   (`repetition` and `nextReviewDate` versus `repetitions`, `nextReview` and
   `lastReviewed`), authorization and existing sync before switching. Test a
   rollback and guest import with representative data.
6. **Park React and payments.** Keep #85 and #86 separate. Resolve React runtime
   ownership before taking the Sandpack work. Compare older #18 and #26 and their
   stashes for unique changes before closing or deleting anything.

## Recovery points

All ten worktrees remain. Three local branches capture tracked and non-ignored
untracked changes before consolidation.

| Local branch | Commit | Contents |
| --- | --- | --- |
| chore/preserve-root-audit | 0be153a | Redesign, branding, discovery, tooling, ADRs and alternate Convex work |
| chore/preserve-practice-ux | 6432bf8 | Additional dashboard, localization and practice changes on the #80 checkout |
| chore/preserve-payments-proxy | 5a36501 | Proxy change on the #18 checkout |

The original five stashes have stable refs under `refs/preserve/20261214/stash-0`
through `stash-4`. The root index has a separate `root-audit-index` ref there.
The extra root stash is `befa155`. The verified pre-consolidation bundle is local
at `.git/consolidation-20261214/project.bundle`. It excludes ignored files and
subsequent commits. Review changes selectively, especially overlapping domain,
proxy, runner, SEO and backend work.

## Verification on 2026-12-15

- `bun run typecheck`, `bun run lint`, `bun run test` (255 tests),
  `node scripts/parse-readme.test.mjs` and a guest production build passed.
  The root package has no `test:scripts` alias on this branch.
- 17 Playwright checks passed against that local build in Chromium. Three tests
  covering first clicks, library navigation and blocked editor CDN access each
  passed three more times. The scratchpad still depends on the editor CDN.
  The simulated Vercel production build rejected placeholder credentials as intended.
  Real authenticated staging remains untested.
- Questions 30, 82 and 102 have output and event-order checks with tracing on and off.
  Across all 930 generated detail pages, 906 displayed the expected source and
  24 text-only questions omitted the code panel. The local guest build produced
  143,925 bytes of uncompressed English Question 1 HTML. Production served 292,044
  bytes. This comparison cannot establish a change in billed ISR reads or latency.
  The linked production team had Observability Plus disabled at the time of
  this check. Route-level read and write counts were unavailable.
