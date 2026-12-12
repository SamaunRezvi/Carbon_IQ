-- The assistant scored against its fixed question set, once per deployed version. Scoring is
-- deterministic, so the score only moves when the code, the questions or the evidence change.
CREATE TABLE assistant_run (
  version     text PRIMARY KEY CHECK (version ~ '^[0-9a-f]{7,40}$'),
  scored_at   timestamptz NOT NULL DEFAULT now(),
  asked       integer NOT NULL CHECK (asked > 0),
  correct     integer NOT NULL CHECK (correct >= 0 AND correct <= asked),
  by_category jsonb NOT NULL,
  metrics     jsonb NOT NULL
);
CREATE INDEX assistant_run_scored_idx ON assistant_run (scored_at);
