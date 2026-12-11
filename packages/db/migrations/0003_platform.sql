-- People and roles, the audit log, projects with consent and benefit sharing, the credit
-- workflow (validation, verification, issue, Article 6 authorization, retirement), the
-- sandbox ledger, field recalibration, devices with calibration, readings and alerts.

-- Survey plots keep their published code so the web app and the database agree on names.
ALTER TABLE plot ADD COLUMN code text;
CREATE UNIQUE INDEX plot_code_idx ON plot (code);

-- Main holds real issuance. Sandbox holds anything resting on simulated readings or made by
-- a test identity. Only the sandbox can be cleared.
CREATE TYPE ledger_kind AS ENUM ('main', 'sandbox');

CREATE TYPE app_role AS ENUM ('landowner', 'auditor', 'registry', 'regulator', 'buyer', 'admin');

CREATE TABLE app_user (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL,
  name        text NOT NULL,
  -- Test identities exist only while the test role switch is on.
  is_test     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz
);
CREATE UNIQUE INDEX app_user_email_idx ON app_user (lower(email));

CREATE TABLE user_role (
  user_id    uuid NOT NULL REFERENCES app_user (id),
  role       app_role NOT NULL,
  granted_by uuid REFERENCES app_user (id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

-- Every change anyone makes, hash-chained like the ledger so a silent edit shows.
CREATE TABLE audit_log (
  seq         bigint PRIMARY KEY CHECK (seq >= 0),
  at          timestamptz NOT NULL,
  actor_id    uuid REFERENCES app_user (id),
  actor_role  app_role,
  action      text NOT NULL,
  target_type text NOT NULL,
  target_id   text NOT NULL,
  detail      jsonb NOT NULL DEFAULT '{}',
  prev_hash   char(64) NOT NULL UNIQUE,
  hash        char(64) NOT NULL UNIQUE
);
CREATE INDEX audit_log_target_idx ON audit_log (target_type, target_id);

CREATE FUNCTION audit_log_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit log entries cannot be changed or deleted';
END $$;

CREATE TRIGGER audit_log_guard
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_guard();

CREATE TABLE project (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code       text NOT NULL UNIQUE,
  name       text NOT NULL CHECK (length(trim(name)) > 0),
  owner_id   uuid NOT NULL REFERENCES app_user (id),
  site_id    bigint NOT NULL REFERENCES site (id),
  ledger     ledger_kind NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE project_plot (
  project_id bigint NOT NULL REFERENCES project (id) ON DELETE CASCADE,
  plot_id    bigint NOT NULL REFERENCES plot (id),
  ledger     ledger_kind NOT NULL,
  PRIMARY KEY (project_id, plot_id),
  -- A plot belongs to one project per ledger, so it cannot be claimed twice.
  UNIQUE (plot_id, ledger)
);

-- Consent is recorded per plot and party. Benefit shares are listed per recipient.
ALTER TABLE consent
  ADD COLUMN project_id    bigint REFERENCES project (id) ON DELETE CASCADE,
  ADD COLUMN party_name    text NOT NULL DEFAULT '',
  ADD COLUMN party_role    text NOT NULL DEFAULT 'owner'
    CHECK (party_role IN ('owner', 'co_owner', 'tenant', 'community')),
  ADD COLUMN document_hash char(64),
  ADD COLUMN recorded_by   uuid REFERENCES app_user (id),
  ADD COLUMN withdrawn_at  timestamptz,
  ADD COLUMN ledger        ledger_kind NOT NULL DEFAULT 'main',
  ADD CHECK (status <> 'withdrawn' OR withdrawn_at IS NOT NULL);

CREATE TABLE benefit_allocation (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consent_id bigint NOT NULL REFERENCES consent (id) ON DELETE CASCADE,
  recipient  text NOT NULL CHECK (length(trim(recipient)) > 0),
  share      double precision NOT NULL CHECK (share > 0 AND share <= 1)
);

-- A carbon method must be loaded, with its citation, before any unit can be in tCO2e.
CREATE TABLE conversion_method (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  citation   text NOT NULL CHECK (length(trim(citation)) > 0),
  parameters jsonb NOT NULL,
  loaded_by  uuid REFERENCES app_user (id),
  loaded_at  timestamptz NOT NULL DEFAULT now(),
  active     boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX conversion_method_active_idx ON conversion_method (active) WHERE active;

ALTER TABLE credit_unit
  DROP CONSTRAINT credit_unit_unit_check,
  ADD COLUMN code         text,
  ADD COLUMN ledger       ledger_kind NOT NULL DEFAULT 'main',
  ADD COLUMN project_id   bigint REFERENCES project (id),
  ADD COLUMN point        double precision CHECK (point >= 0),
  ADD COLUMN level        double precision CHECK (level > 0 AND level < 1),
  ADD COLUMN method_id    bigint REFERENCES conversion_method (id),
  ADD COLUMN proposed_by  uuid REFERENCES app_user (id),
  ADD COLUMN verified_by  uuid REFERENCES app_user (id),
  ADD COLUMN issued_by    uuid REFERENCES app_user (id),
  ADD COLUMN beneficiary  text,
  ADD COLUMN created_at   timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN updated_at   timestamptz NOT NULL DEFAULT now(),
  ADD CHECK (unit IN ('tCO2e', 'index')),
  -- Index units can be reviewed but never issued.
  ADD CHECK (state NOT IN ('issued', 'authorized', 'retired') OR unit = 'tCO2e'),
  ADD CHECK (state NOT IN ('issued', 'authorized', 'retired') OR consent_id IS NOT NULL),
  -- The person who verified a unit cannot issue it.
  ADD CHECK (issued_by IS NULL OR verified_by IS NULL OR issued_by <> verified_by),
  ADD CHECK (point IS NULL OR quantity <= point);
CREATE UNIQUE INDEX credit_unit_code_idx ON credit_unit (code);
-- One open unit per plot on each ledger. A rejected unit frees the plot.
CREATE UNIQUE INDEX credit_unit_open_plot_idx ON credit_unit (plot_id, ledger)
  WHERE state <> 'rejected';

ALTER TABLE ledger_batch
  ADD COLUMN ledger    ledger_kind NOT NULL DEFAULT 'main',
  ADD COLUMN first_seq bigint,
  ADD COLUMN last_seq  bigint;

-- Each ledger is its own chain from the genesis hash.
ALTER TABLE ledger_entry
  DROP CONSTRAINT ledger_entry_prev_hash_key,
  DROP CONSTRAINT ledger_entry_hash_key,
  ADD COLUMN ledger ledger_kind NOT NULL DEFAULT 'main',
  ADD COLUMN seq    bigint,
  ADD COLUMN at     timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT ledger_entry_seq_key UNIQUE (ledger, seq),
  ADD CONSTRAINT ledger_entry_prev_hash_key UNIQUE (ledger, prev_hash),
  ADD CONSTRAINT ledger_entry_hash_key UNIQUE (ledger, hash);

-- Main entries can never be removed. Sandbox entries can, only by the purge command, which
-- sets carbon_iq.purge for its own transaction.
CREATE OR REPLACE FUNCTION ledger_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.ledger = 'sandbox' AND current_setting('carbon_iq.purge', true) = 'on' THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'ledger entries cannot be deleted';
  END IF;
  IF OLD.batch_id IS NOT NULL
     OR (to_jsonb(NEW) - 'batch_id') IS DISTINCT FROM (to_jsonb(OLD) - 'batch_id') THEN
    RAISE EXCEPTION 'ledger entries cannot be changed';
  END IF;
  RETURN NEW;
END $$;

-- Written automatically when a unit is proposed. Its hash goes into the ledger.
CREATE TABLE validation_report (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id    bigint NOT NULL REFERENCES credit_unit (id),
  ledger     ledger_kind NOT NULL,
  passed     boolean NOT NULL,
  report     jsonb NOT NULL,
  hash       char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The auditor's own measurement of a plot, used to verify a unit and to recalibrate a site.
CREATE TABLE field_check (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id      bigint NOT NULL REFERENCES plot (id),
  unit_id      bigint REFERENCES credit_unit (id),
  ledger       ledger_kind NOT NULL,
  auditor_id   uuid NOT NULL REFERENCES app_user (id),
  value        double precision NOT NULL CHECK (value >= 0),
  value_unit   text NOT NULL,
  method       text NOT NULL CHECK (length(trim(method)) > 0),
  trees        jsonb NOT NULL DEFAULT '[]',
  measured_on  date NOT NULL,
  notes        text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX field_check_plot_idx ON field_check (plot_id);

CREATE TABLE recalibration (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  site_id     bigint NOT NULL REFERENCES site (id),
  ledger      ledger_kind NOT NULL,
  run_by      uuid NOT NULL REFERENCES app_user (id),
  plots_used  integer NOT NULL CHECK (plots_used >= 0),
  before_fit  jsonb NOT NULL,
  after_fit   jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Article 6: the national authority authorizes a unit for transfer and records the
-- corresponding adjustment it will apply.
CREATE TABLE authorization_record (
  id                       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id                  bigint NOT NULL UNIQUE REFERENCES credit_unit (id),
  ledger                   ledger_kind NOT NULL,
  letter_ref               text NOT NULL CHECK (length(trim(letter_ref)) > 0),
  acquiring_party          text NOT NULL CHECK (length(trim(acquiring_party)) > 0),
  use_type                 text NOT NULL CHECK (use_type IN ('ndc', 'oimp')),
  first_transfer           text NOT NULL CHECK (first_transfer IN ('authorization', 'issuance', 'use_or_cancellation')),
  corresponding_adjustment text NOT NULL CHECK (length(trim(corresponding_adjustment)) > 0),
  authorized_by            uuid NOT NULL REFERENCES app_user (id),
  authorized_at            timestamptz NOT NULL DEFAULT now()
);

-- Devices sign every message with an Ed25519 key. Only the public key is stored.
CREATE TYPE reading_origin AS ENUM ('device', 'simulated');

CREATE TABLE device (
  id            text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{3,64}$'),
  origin        reading_origin NOT NULL,
  site_id       bigint NOT NULL REFERENCES site (id),
  plot_id       bigint REFERENCES plot (id),
  label         text NOT NULL,
  public_key    text NOT NULL,
  variables     text[] NOT NULL CHECK (cardinality(variables) > 0),
  registered_by uuid REFERENCES app_user (id),
  registered_at timestamptz NOT NULL DEFAULT now(),
  retired_at    timestamptz,
  UNIQUE (id, origin)
);

CREATE TABLE device_calibration (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id      text NOT NULL REFERENCES device (id) ON DELETE CASCADE,
  variable       text NOT NULL,
  offset_value   double precision NOT NULL,
  scale          double precision NOT NULL CHECK (scale > 0),
  reference      text NOT NULL CHECK (length(trim(reference)) > 0),
  certificate    text NOT NULL CHECK (length(trim(certificate)) > 0),
  performed_by   uuid REFERENCES app_user (id),
  performed_at   timestamptz NOT NULL,
  valid_until    timestamptz NOT NULL,
  CHECK (valid_until > performed_at)
);
CREATE INDEX device_calibration_idx ON device_calibration (device_id, variable, performed_at);

-- One signed message from a device. Integrity failures never reach this table; they are
-- kept in reading_rejection instead.
CREATE TABLE reading_message (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id    text NOT NULL,
  origin       reading_origin NOT NULL,
  seq          bigint NOT NULL CHECK (seq >= 0),
  observed_at  timestamptz NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now(),
  payload_hash char(64) NOT NULL UNIQUE,
  signature    text NOT NULL,
  anomaly      text NOT NULL DEFAULT 'none' CHECK (anomaly IN ('none', 'flagged')),
  verification text NOT NULL DEFAULT 'unverified'
    CHECK (verification IN ('unverified', 'verified', 'disputed')),
  verified_by  uuid REFERENCES app_user (id),
  verified_at  timestamptz,
  UNIQUE (device_id, seq),
  FOREIGN KEY (device_id, origin) REFERENCES device (id, origin) ON DELETE CASCADE
);
CREATE INDEX reading_message_time_idx ON reading_message (device_id, observed_at);

CREATE TABLE reading (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_id     bigint NOT NULL REFERENCES reading_message (id) ON DELETE CASCADE,
  variable       text NOT NULL,
  raw_value      double precision NOT NULL,
  value          double precision NOT NULL,
  unit           text NOT NULL,
  calibration_id bigint REFERENCES device_calibration (id) ON DELETE CASCADE,
  UNIQUE (message_id, variable)
);

CREATE TABLE reading_rejection (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id    text,
  origin       reading_origin,
  received_at  timestamptz NOT NULL DEFAULT now(),
  reason       text NOT NULL,
  payload_hash char(64),
  detail       jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX reading_rejection_time_idx ON reading_rejection (received_at);

CREATE TABLE alert (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id       text NOT NULL REFERENCES device (id) ON DELETE CASCADE,
  message_id      bigint REFERENCES reading_message (id) ON DELETE CASCADE,
  kind            text NOT NULL,
  severity        text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  detail          jsonb NOT NULL DEFAULT '{}',
  raised_at       timestamptz NOT NULL DEFAULT now(),
  acknowledged_by uuid REFERENCES app_user (id),
  acknowledged_at timestamptz,
  note            text NOT NULL DEFAULT ''
);
CREATE INDEX alert_open_idx ON alert (raised_at) WHERE acknowledged_at IS NULL;

-- The feeder's store: prepared messages for simulated devices and the keys that sign them.
-- Both belong only to simulated devices and go when those devices are purged.
CREATE TABLE feed_key (
  device_id   text PRIMARY KEY,
  origin      reading_origin NOT NULL DEFAULT 'simulated' CHECK (origin = 'simulated'),
  private_key text NOT NULL,
  FOREIGN KEY (device_id, origin) REFERENCES device (id, origin) ON DELETE CASCADE
);

CREATE TABLE feed_item (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id   text NOT NULL,
  origin      reading_origin NOT NULL DEFAULT 'simulated' CHECK (origin = 'simulated'),
  seq         bigint NOT NULL,
  due_at      timestamptz NOT NULL,
  readings    jsonb NOT NULL,
  sent_at     timestamptz,
  outcome     text,
  UNIQUE (device_id, seq),
  FOREIGN KEY (device_id, origin) REFERENCES device (id, origin) ON DELETE CASCADE
);
CREATE INDEX feed_item_due_idx ON feed_item (due_at) WHERE sent_at IS NULL;
