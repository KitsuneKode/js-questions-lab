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
the promotion workflow. The last checked release was v0.1.7. Keep this PR in draft until staging passes.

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
- Keep compact navigation rows in the page. Load search text per locale on quick search
  or a text filter, with retry and deduplication. Wait for matches before navigating
  a filtered set. Removed unconditional neighbor prefetch and blanket content tracing.
  Library and related cards get summaries with three-line previews. Navigation
  prefetch starts on sustained hover or focus. Only Latin fonts are preloaded.
  Other subsets load when needed.
- Static HTML now includes the highlighted question source. The interactive view
  and debugger reuse it. Load search, the runner, Markdown renderer and replay
  tools on demand. Each route group passes its own client translations.
  Only the editable scratchpad needs Monaco. The library and marketing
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
   The integrated site configuration and public links supersede #87.
2. **Finish the worker and replay review.** The worker API restrictions from #81
   are included. Only the worker directive of its CSP is active. Reconcile custom
   Clerk origins and Monaco in staging before adopting a broader policy.
   Investigate async suspension, accurate Promise queue timing, variable capture
   and the current placeholder for the value of `this` in the scope inspector.
   Extend the three corpus regressions to runnable questions with verifiable answers.
3. **Verify progress on staging.** The branch incorporates #80, #82, #83 and
   #84 in that order. It keeps Supabase and excludes the unused Convex scaffold.
   Review the combined changes against the 17 original discussions on #80.
   Apply the four migrations after the April baseline in order on an isolated
   staging database. Run the [database checks](../supabase/verification/README.md)
   on an empty test database. Set `SUPABASE_SECRET_KEY` on the server before
   testing signed-in writes. Coordinate the permission change with the app
   rollout. The previous app relies on write permissions that the migration removes.
   Test guest import twice, self-grading the last due question, weekly totals,
   display names and streaks. Test retries and concurrent updates. Progress and
   XP writes still use separate requests and users can edit their progress.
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
   ownership before taking the Sandpack work. Both drafts still depend on
   `fix/engagement-correctness`. Keep that branch until the drafts are rebased
   onto the accepted work in `dev`. The old #18 and #26 branches remain available.

## Deferred work

The alternate redesign, extra practice UX and older payment changes are preserved
separately. Review those changes selectively, especially overlapping domain,
proxy, runner, SEO and backend work. No brand or payment change is part of this PR.

## Integrated checks on 2026-12-15

- Lint, typecheck, 353 unit tests, the parser tests and a local guest production
  build passed. Chromium passed 20 Playwright tests. The separate mobile check
  covered nine routes per locale and quick search in all six locales.
- All eight migrations and the transaction-based engagement smoke test passed in
  local PGlite with stubbed auth roles. This does not verify Clerk or hosted RLS.

## Verification before the progress integration on 2026-12-15

- `bun run typecheck`, `bun run lint`, `bun run test` (263 tests),
  `node scripts/parse-readme.test.mjs` and a guest production build passed.
  The root package has no `test:scripts` alias on this branch.
- 20 Playwright checks passed against that local build in Chromium, including search
  retries and replay with the editor CDN blocked. Question 30 displayed its code
  without horizontal page overflow at 390px in all six locales.
  The simulated Vercel production build rejected placeholder credentials as intended.
  Real authenticated staging remains untested.
- Questions 30, 82 and 102 have output and event-order checks with tracing on and off.
  Across all 930 generated detail pages, 906 displayed the expected source and
  24 text-only questions omitted the code panel. All 930 had at most three
  related previews and no full search index.

## Scanner-only performance check

The scanner checked 195 files and 22 routes. It flagged four dynamic routes
(dashboard, leaderboard and auth) and three Markdown handlers. Those handlers
already generate static responses and send cache headers through a shared helper.
Kept all seven cache policies unchanged. The CLI returned no billing breakdown
and route-level reads and writes were unavailable. No plan changes were made.

Compared `941da0b` against `33fe613` using a fresh Chromium context at
1280 × 800 for each English page. Summed encoded response body bytes for the
document and resources 1.5 seconds after network idle, before interaction.
Two runs of the updated build returned the same totals.

| Page | Before (bytes) | After (bytes) | Automatic route requests before → after |
| --- | ---: | ---: | ---: |
| Home | 864,230 | 595,970 | 26 → 0 |
| Question library | 889,364 | 609,208 | 26 → 0 |
| Question 1 | 1,059,188 | 630,363 | 28 → 0 |

Uncompressed library HTML fell from 325,677 to 243,230 bytes. English Question 1
HTML fell from 143,925 to 137,936 bytes. Some transfers move to first use.
These results cannot establish production latency, full-session traffic or
billed ISR savings.

## Deployment storage and code splitting on 2026-12-15

Before PR cleanup, the project had 14 ready deployments, all with 930 question detail paths.
Ten were previews on branches with open PRs, one was the preview for
`dev` with an assigned domain, and three were production deployments.
These match [Vercel's retention exceptions](https://vercel.com/docs/deployment-retention).
Keep the staging domain and production rollback history. No deployments were deleted.
Recheck retention after PR closure before estimating any storage savings.

The reported 12.82 GB is consistent with repeated large builds. Fourteen copies
of the reconstructed release's app directory alone would be 12.32 GB. The
usage command returned HTTP 404, and the inspector repeats the same function
digest across many paths. Summing those function sizes would overcount.
[Deployment Storage](https://vercel.com/docs/deployment-storage) covers retained
outputs. Local file sizes show the scale. Actual billing remains unverified.

Run `bun run build` and then `node scripts/measure-build-output.mjs` at the root.
The script sums logical file bytes and reports static assets and server chunks
separately. The question subset includes HTML, RSC payloads, full and partial
segments, and metadata. It is already included in the app total.

| Local guest build | Next server/app bytes | Question subset bytes | Question pages |
| --- | ---: | ---: | ---: |
| Production source 37085f4 with working font config | 879,792,151 | 857,395,534 | 930 |
| Prior optimizations 941da0b | 372,374,594 | 350,661,598 | 930 |
| Compact navigation and scoped messages | 277,123,309 | 257,070,160 | 930 |
| Integrated practice and review | 303,249,710 | 279,975,639 | 930 |

The old Google Fonts build failed, so the release reconstruction used the same
font configuration as the working branch. The compact navigation pass saved 95,251,285
app bytes. Static assets changed from 6,613,881 to 6,614,975 bytes. Splitting
the shared search dialog and practice runner primarily changes download timing.
The scratchpad still imports the runner within its existing lazy boundary.

Fresh guest Chromium sessions on English Question 1 transferred 456,866 bytes
of JavaScript before interaction, down from 475,065 at `941da0b`. Total encoded
response bodies were 591,894 bytes on home, 599,201 on the library and 607,777
on Question 1. Two runs agreed. Mobile checks covered seven routes in each
locale, including opening, focusing and closing quick search.

Next 16.2.3's experimental analyzer captured 26 routes before and after.
This version lacks the newer JSONL export. The client check used analyzer
source paths and built JavaScript. The seven progress and engagement imports
were client references to server actions. A Clerk environment variable name
appeared in bundled dependency code. No secret value or server database
implementation was found in the checked guest chunks. Authenticated deployment
behavior and the full production import graph remain unverified.
