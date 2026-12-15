-- How many model-written replies each person has used today, so the daily limit holds.
CREATE TABLE assistant_use (
  user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
  day     date NOT NULL,
  n       integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
