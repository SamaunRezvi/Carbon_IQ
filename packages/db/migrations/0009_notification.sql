-- One row per person who should hear about something. A notice is addressed to a single account,
-- never to a role as a whole, so what one role is told cannot be read by another. Text is not
-- stored: only the kind and its details, so each reader gets it in their own language.
CREATE TABLE notification (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES app_user (id),
  kind       text NOT NULL CHECK (length(kind) BETWEEN 1 AND 60),
  params     jsonb NOT NULL DEFAULT '{}'::jsonb,
  link       text NOT NULL DEFAULT '/' CHECK (link ~ '^/([A-Za-z0-9_.-][A-Za-z0-9/_.-]*)?$' AND length(link) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at    timestamptz
);
CREATE INDEX notification_user_idx ON notification (user_id, created_at DESC);
CREATE INDEX notification_unread_idx ON notification (user_id) WHERE read_at IS NULL;
