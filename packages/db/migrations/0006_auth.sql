-- Sign-in. Accounts for the higher roles are made by an administrator; landowners and buyers
-- may sign in on their own and are checked by an administrator before they can act.

-- One Google account per platform account, fixed by Google's stable subject id, not the email,
-- so a changed or reused address cannot take over an account.
CREATE TABLE user_identity (
  provider     text NOT NULL CHECK (provider IN ('google')),
  subject      text NOT NULL CHECK (length(subject) > 0),
  user_id      uuid NOT NULL REFERENCES app_user (id),
  email        text NOT NULL,
  linked_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE UNIQUE INDEX user_identity_user_provider_idx ON user_identity (user_id, provider);

-- Only a hash of the cookie token is kept, so a copy of this table cannot be used to sign in.
CREATE TABLE user_session (
  token_hash   char(64) PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES app_user (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  ended_at     timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX user_session_user_idx ON user_session (user_id);

-- A person who signed in on their own asks to act as a landowner or a buyer. The role is given
-- only when an administrator approves; the higher roles are never asked for here.
CREATE TABLE account_request (
  user_id      uuid PRIMARY KEY REFERENCES app_user (id),
  role         app_role NOT NULL CHECK (role IN ('landowner', 'buyer')),
  note         text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  requested_at timestamptz NOT NULL DEFAULT now(),
  decision     text CHECK (decision IN ('approved', 'rejected')),
  reason       text,
  decided_by   uuid REFERENCES app_user (id),
  decided_at   timestamptz,
  CHECK ((decision IS NULL) = (decided_at IS NULL)),
  CHECK (decision IS DISTINCT FROM 'rejected' OR length(trim(coalesce(reason, ''))) > 0)
);
