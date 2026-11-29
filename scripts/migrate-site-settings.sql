-- Greeting banner, edited from /admin.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO site_settings (key, value)
VALUES (
    'greeting_message',
    'Good luck for the next semester. Contribute this year''s papers so future students can use them.'
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO site_settings (key, value)
VALUES ('greeting_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

-- PostgREST keeps a schema cache. Without this, a new table answers
-- PGRST205 until the API process restarts.
NOTIFY pgrst, 'reload schema';
