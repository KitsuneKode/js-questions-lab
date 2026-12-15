# Question Discovery And Progress Architecture

This note captures the implementation decisions for the question library, filter URL model, and local progress mechanics.

## Filters And URL State

- Question discovery state lives in the URL so links are shareable, reload-safe, and compatible with static generation.
- Multi-select filters use repeated query params, for example `?tags=scope&tags=async&difficulties=beginner`.
- Server-compatible filtering logic lives in `apps/web/lib/content/query.ts`.
- Library cards and related questions use summaries with up to three lines of code. Question navigation uses compact rows with ID, title, tags, difficulty and runnable status. Keep both conversions in `lib/content/navigation-index.ts` in sync.
- The practice and library pages load one shared search dialog on demand. Practice shortcuts pause while search is open.
- Opening quick search or visiting a URL with a text query loads `/api/question-search/[locale]`. The library and practice view share a request per locale. On failure, offer a retry and wait for results before enabling scoped navigation.
- Tag, difficulty, progress and runnable filters work without downloading search text.

## Scoped Navigation

- Prev/next navigation and keyboard shortcuts should stay aware of the active filtered subset.
- Query params are preserved across question detail navigation so users can move within the same scoped practice session.
- Main navigation and cards prefetch on sustained hover or keyboard focus. The footer skips prefetching.
- Client-only search-param consumers should remain behind Suspense or explicit client-only boundaries to avoid breaking static generation.

## Progress Model

- Core practice works without auth and stores progress locally first.
- Section progress is topic-based and persists in local storage.
- SRS data is stored per question and drives review recommendations when available.
- Authenticated sync should augment this model, not replace the guest-first local behavior.

## Content Identity

- The English corpus is the authoritative ID set for static question generation.
- Localized content should map onto the same IDs; do not introduce locale-exclusive IDs without revisiting `generateStaticParams`, SEO, and API assumptions.
