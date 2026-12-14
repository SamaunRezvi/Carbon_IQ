-- A profile picture per account. It comes from Google at sign-in, or the person uploads their
-- own (kept as a small inline image). A picture the person chose is never replaced by Google's.
CREATE TABLE user_profile (
  user_id    uuid PRIMARY KEY REFERENCES app_user (id),
  photo      text CHECK (
    photo IS NULL
    OR (photo ~ '^https://[a-z0-9.-]+\.googleusercontent\.com/' AND length(photo) <= 2000)
    OR (photo ~ '^data:image/(png|jpeg|webp);base64,' AND length(photo) <= 220000)
  ),
  custom     boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
