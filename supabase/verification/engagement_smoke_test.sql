-- Engagement schema smoke test
-- Run on an isolated database after applying all migrations.
-- Safe to run in Supabase SQL Editor or via psql: all writes are rolled back.

BEGIN;

SET LOCAL TIME ZONE 'UTC';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_class
    WHERE relname = 'xp_events' AND relkind = 'r'
  ) THEN
    RAISE EXCEPTION 'Missing table: xp_events';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_class
    WHERE relname = 'user_streaks' AND relkind = 'r'
  ) THEN
    RAISE EXCEPTION 'Missing table: user_streaks';
  END IF;

  IF to_regclass('public.leaderboard_weekly') IS NOT NULL
    OR to_regclass('public.leaderboard_alltime') IS NOT NULL THEN
    RAISE EXCEPTION 'Legacy leaderboard views must be absent';
  END IF;
END
$$;

DO $$
DECLARE
  xp_user_default text;
  streak_user_default text;
  xp_rls_enabled boolean;
  streak_rls_enabled boolean;
BEGIN
  SELECT pg_get_expr(ad.adbin, ad.adrelid)
  INTO xp_user_default
  FROM pg_attrdef ad
  JOIN pg_attribute a
    ON a.attrelid = ad.adrelid
   AND a.attnum = ad.adnum
  JOIN pg_class c
    ON c.oid = ad.adrelid
  WHERE c.relname = 'xp_events'
    AND a.attname = 'user_id';

  IF xp_user_default IS NULL OR xp_user_default NOT LIKE '%auth.jwt()%sub%' THEN
    RAISE EXCEPTION 'xp_events.user_id default is not tied to Clerk subject: %', xp_user_default;
  END IF;

  SELECT pg_get_expr(ad.adbin, ad.adrelid)
  INTO streak_user_default
  FROM pg_attrdef ad
  JOIN pg_attribute a
    ON a.attrelid = ad.adrelid
   AND a.attnum = ad.adnum
  JOIN pg_class c
    ON c.oid = ad.adrelid
  WHERE c.relname = 'user_streaks'
    AND a.attname = 'user_id';

  IF streak_user_default IS NULL OR streak_user_default NOT LIKE '%auth.jwt()%sub%' THEN
    RAISE EXCEPTION 'user_streaks.user_id default is not tied to Clerk subject: %', streak_user_default;
  END IF;

  SELECT relrowsecurity
  INTO xp_rls_enabled
  FROM pg_class
  WHERE relname = 'xp_events';

  IF xp_rls_enabled IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'xp_events must have RLS enabled';
  END IF;

  SELECT relrowsecurity
  INTO streak_rls_enabled
  FROM pg_class
  WHERE relname = 'user_streaks';

  IF streak_rls_enabled IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'user_streaks must have RLS enabled';
  END IF;
END
$$;

DO $$
DECLARE
  missing_policy_count integer;
  leftover_write_policy_count integer;
  xp_delta_bounded boolean;
BEGIN
  SELECT COUNT(*)
  INTO missing_policy_count
  FROM (
    VALUES
      ('xp_events', 'users can read own xp_events', 'authenticated'),
      ('user_streaks', 'users can read own user_streaks', 'authenticated'),
      ('user_xp_totals', 'users can read own user_xp_totals', 'authenticated')
  ) AS expected(tablename, policyname, role_name)
  LEFT JOIN pg_policies p
    ON p.tablename = expected.tablename
   AND p.policyname = expected.policyname
   AND expected.role_name = ANY (p.roles)
  WHERE p.policyname IS NULL;

  IF missing_policy_count <> 0 THEN
    RAISE EXCEPTION 'Expected RLS SELECT policies are missing or not scoped to authenticated';
  END IF;

  SELECT COUNT(*)
  INTO leftover_write_policy_count
  FROM pg_policies
  WHERE tablename IN ('xp_events', 'user_streaks', 'user_xp_totals')
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL');

  IF leftover_write_policy_count <> 0 THEN
    RAISE EXCEPTION 'Engagement tables must not allow authenticated writes via RLS';
  END IF;

  IF has_table_privilege('authenticated', 'public.xp_events', 'INSERT')
    OR has_table_privilege('authenticated', 'public.user_xp_totals', 'INSERT')
    OR has_table_privilege('authenticated', 'public.user_streaks', 'INSERT')
    OR has_table_privilege('anon', 'public.xp_events', 'INSERT')
  THEN
    RAISE EXCEPTION 'authenticated/anon must not have INSERT on engagement write tables';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'xp_events_xp_delta_bounds'
  )
  INTO xp_delta_bounded;

  IF xp_delta_bounded IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'xp_events must constrain xp_delta between -50 and 50';
  END IF;
END
$$;

DO $$
DECLARE
  missing_index_count integer;
BEGIN
  SELECT COUNT(*)
  INTO missing_index_count
  FROM (
    VALUES
      ('idx_xp_events_user_created'),
      ('idx_xp_events_user_question_created')
  ) AS expected(indexname)
  LEFT JOIN pg_indexes i
    ON i.indexname = expected.indexname
  WHERE i.indexname IS NULL;

  IF missing_index_count <> 0 THEN
    RAISE EXCEPTION 'Expected engagement indexes are missing';
  END IF;
END
$$;

DO $$
DECLARE
  reader text;
BEGIN
  FOREACH reader IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF NOT has_function_privilege(reader, 'public.get_weekly_leaderboard(integer)', 'EXECUTE')
      OR NOT has_function_privilege(reader, 'public.get_alltime_leaderboard(integer)', 'EXECUTE') THEN
      RAISE EXCEPTION 'Missing leaderboard access for %', reader;
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  week_start_utc timestamptz := date_trunc('week', NOW());
BEGIN
  INSERT INTO public.xp_events (user_id, question_id, event_type, xp_delta, created_at)
  VALUES
    ('smoke_user_a', 101, 'correct', 10, week_start_utc - INTERVAL '1 second'),
    ('smoke_user_a', 101, 'correct', 8, week_start_utc),
    ('smoke_user_a', 101, 'wrong', -3, week_start_utc + INTERVAL '1 second'),
    ('smoke_user_b', 102, 'correct', 20, week_start_utc);

  INSERT INTO public.user_xp_totals (user_id, display_name, total_xp)
  VALUES ('smoke_user_a', 'Smoke A', 15), ('smoke_user_b', 'Smoke B', 20);

  IF NOT EXISTS (
    SELECT 1 FROM public.get_weekly_leaderboard(100)
    WHERE display_name = 'Smoke A' AND total_xp = 5 AND rank = 2
  ) OR NOT EXISTS (
    SELECT 1 FROM public.get_weekly_leaderboard(100)
    WHERE display_name = 'Smoke B' AND total_xp = 20 AND rank = 1
  ) THEN
    RAISE EXCEPTION 'Weekly ranks must use the net total since Monday UTC';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.get_alltime_leaderboard(100)
    WHERE display_name = 'Smoke A' AND total_xp = 15
  ) THEN
    RAISE EXCEPTION 'All-time leaderboard must show persisted totals';
  END IF;
END $$;

DO $$
DECLARE
  learner text := gen_random_uuid()::text;
BEGIN
  FOR question IN 1..2 LOOP
    INSERT INTO public.xp_events (user_id, question_id, event_type, xp_delta, submission_id, event_index)
    VALUES (learner, question, 'srs_clear', 25, 'srs-clear:2026-12-15', 0)
    ON CONFLICT (user_id, submission_id, event_index) DO NOTHING;
  END LOOP;

  IF (SELECT SUM(xp_delta) FROM public.xp_events WHERE user_id = learner) IS DISTINCT FROM 25 THEN
    RAISE EXCEPTION 'A retried review bonus must award 25 XP exactly once';
  END IF;
END $$;

DO $$
DECLARE
  streak_row user_streaks%ROWTYPE;
BEGIN
  INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date, updated_at)
  VALUES ('smoke_user_a', 3, 5, CURRENT_DATE, NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET current_streak = EXCLUDED.current_streak,
      longest_streak = EXCLUDED.longest_streak,
      last_activity_date = EXCLUDED.last_activity_date,
      updated_at = EXCLUDED.updated_at;

  INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date, updated_at)
  VALUES ('smoke_user_a', 4, 5, CURRENT_DATE + 1, NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET current_streak = EXCLUDED.current_streak,
      longest_streak = EXCLUDED.longest_streak,
      last_activity_date = EXCLUDED.last_activity_date,
      updated_at = EXCLUDED.updated_at;

  SELECT *
  INTO streak_row
  FROM user_streaks
  WHERE user_id = 'smoke_user_a';

  IF streak_row.current_streak <> 4 OR streak_row.longest_streak <> 5 THEN
    RAISE EXCEPTION 'user_streaks upsert failed: current %, longest %',
      streak_row.current_streak,
      streak_row.longest_streak;
  END IF;

  IF streak_row.last_activity_date <> CURRENT_DATE + 1 THEN
    RAISE EXCEPTION 'user_streaks last_activity_date mismatch: %', streak_row.last_activity_date;
  END IF;
END
$$;

SELECT 'Engagement schema smoke test passed.' AS result;

ROLLBACK;
