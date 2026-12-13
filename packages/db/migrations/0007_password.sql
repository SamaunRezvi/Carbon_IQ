-- Sign-in with an email and a password, next to Google. Only a salted hash of a password is kept.

-- When the person showed they own the address: by signing in with Google, or by using a link sent
-- to it. A password account made on the sign-up page starts unverified, so its address is not
-- trusted for anything that matters (an administrator listed by address, or joining a Google
-- account).
ALTER TABLE app_user ADD COLUMN email_verified_at timestamptz;
UPDATE app_user SET email_verified_at = now()
 WHERE id IN (SELECT user_id FROM user_identity WHERE provider = 'google');

CREATE TABLE user_password (
  user_id     uuid PRIMARY KEY REFERENCES app_user (id),
  hash        text NOT NULL,
  -- Set when an administrator handed out a temporary password: it must be replaced at once.
  must_change boolean NOT NULL DEFAULT false,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Wrong passwords per address, kept under a hash of the address. Five in fifteen minutes locks
-- sign-in for that address for fifteen minutes.
CREATE TABLE login_failure (
  key          char(64) PRIMARY KEY,
  failures     integer NOT NULL CHECK (failures > 0),
  first_at     timestamptz NOT NULL,
  locked_until timestamptz
);

-- Links sent by email: confirm an address, or choose a new password. Only a hash is kept.
CREATE TABLE email_token (
  token_hash char(64) PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES app_user (id),
  purpose    text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX email_token_user_idx ON email_token (user_id, purpose);
