CREATE UNIQUE INDEX idx_xp_events_submission
  ON public.xp_events (user_id, submission_id, event_index);

DROP INDEX IF EXISTS public.idx_xp_events_idempotency;
