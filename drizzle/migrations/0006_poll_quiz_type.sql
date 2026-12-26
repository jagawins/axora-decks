-- Add 'quiz' to the poll_type check constraint
-- The LivePollCreator already supports quiz type but the DB constraint didn't include it

ALTER TABLE public.live_polls DROP CONSTRAINT IF EXISTS live_polls_poll_type_check;
ALTER TABLE public.live_polls ADD CONSTRAINT live_polls_poll_type_check
  CHECK (poll_type IN ('multiple-choice', 'yes-no', 'rating', 'qa', 'wordcloud', 'survey', 'quiz'));
