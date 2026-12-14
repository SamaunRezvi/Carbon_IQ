-- The selling loop: an asking price on a unit, the purchases that follow, and a way for the
-- administrator to start the demonstration again from empty workspaces.

-- A unit whose quantity comes from the prototype basis, not from an approved carbon method.
ALTER TABLE credit_unit ADD COLUMN prototype boolean NOT NULL DEFAULT false;

CREATE TABLE unit_listing (
  unit_id    bigint PRIMARY KEY REFERENCES credit_unit (id),
  price_bdt  numeric(14, 2) NOT NULL CHECK (price_bdt >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per purchase. The buyer says what was paid and how; the landowner confirms the money
-- arrived, and only then is the unit sold. A declined purchase frees the unit again.
CREATE TABLE sale (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id    bigint NOT NULL REFERENCES credit_unit (id),
  buyer_id   uuid NOT NULL REFERENCES app_user (id),
  amount     numeric(14, 2) NOT NULL CHECK (amount > 0),
  currency   text NOT NULL CHECK (currency IN ('BDT', 'USD')),
  reference  text NOT NULL CHECK (length(trim(reference)) > 0),
  country    text NOT NULL DEFAULT '',
  status     text NOT NULL CHECK (status IN ('claimed', 'confirmed', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES app_user (id)
);
-- A unit has at most one purchase waiting or finished at a time.
CREATE UNIQUE INDEX sale_one_open_idx ON sale (unit_id) WHERE status IN ('claimed', 'confirmed');
CREATE INDEX sale_buyer_idx ON sale (buyer_id);

-- The ledger and the audit log stay append-only. The one exception is the administrator's reset
-- of demonstration data, which sets carbon_iq.reset for its own transaction.
CREATE OR REPLACE FUNCTION ledger_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_setting('carbon_iq.reset', true) = 'on' THEN
      RETURN OLD;
    END IF;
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

CREATE OR REPLACE FUNCTION audit_log_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('carbon_iq.reset', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'audit log entries cannot be changed or deleted';
END $$;
