-- Columns for the public request board. Existing rows were never screened,
-- so a newly added moderation_status defaults to pending and stays off
-- the board until a reviewer publishes it. Re-running this does not
-- reset rows that are already published.

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'request';

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS email TEXT;

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS progress_status TEXT NOT NULL DEFAULT 'open';

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS acknowledgement TEXT;

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS flagged BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

ALTER TABLE feature_requests
    ADD COLUMN IF NOT EXISTS reviewed_by TEXT;

ALTER TABLE feature_requests DROP CONSTRAINT IF EXISTS feature_requests_kind_check;
ALTER TABLE feature_requests
    ADD CONSTRAINT feature_requests_kind_check
    CHECK (kind IN ('request', 'feedback'));

ALTER TABLE feature_requests DROP CONSTRAINT IF EXISTS feature_requests_moderation_check;
ALTER TABLE feature_requests
    ADD CONSTRAINT feature_requests_moderation_check
    CHECK (moderation_status IN ('pending', 'published', 'hidden'));

ALTER TABLE feature_requests DROP CONSTRAINT IF EXISTS feature_requests_progress_check;
ALTER TABLE feature_requests
    ADD CONSTRAINT feature_requests_progress_check
    CHECK (progress_status IN ('open', 'added', 'completed'));

CREATE INDEX IF NOT EXISTS idx_feature_requests_moderation_timestamp
    ON feature_requests (moderation_status, timestamp DESC);

NOTIFY pgrst, 'reload schema';
