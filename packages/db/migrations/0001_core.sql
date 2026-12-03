-- Core schema: provenance, sites and plots, measurements, estimates, credit units, ledger.
-- Coordinates are WGS84 longitude/latitude. Site outlines are stored as GeoJSON.

CREATE TYPE data_origin AS ENUM ('published_dataset', 'field_entry', 'simulation');
CREATE TYPE unit_state AS ENUM ('proposed', 'issued', 'retired', 'rejected');
CREATE TYPE consent_status AS ENUM ('pending', 'granted', 'withdrawn');

CREATE TABLE source (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       text NOT NULL,
  licence     text NOT NULL,
  url         text NOT NULL,
  retrieved_at date NOT NULL,
  attribution text NOT NULL
);

CREATE TABLE dataset (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id   bigint NOT NULL REFERENCES source (id),
  version     text NOT NULL,
  description text NOT NULL,
  UNIQUE (source_id, version)
);

CREATE TABLE site (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name     text NOT NULL UNIQUE,
  region   text NOT NULL,
  geometry jsonb
);

CREATE TABLE plot (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  site_id    bigint NOT NULL REFERENCES site (id),
  dataset_id bigint REFERENCES dataset (id),
  origin     data_origin NOT NULL,
  lon        double precision NOT NULL CHECK (lon BETWEEN -180 AND 180),
  lat        double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  attributes jsonb NOT NULL DEFAULT '{}',
  -- Lets child rows prove they share this plot's origin.
  UNIQUE (id, origin),
  CHECK (origin <> 'published_dataset' OR dataset_id IS NOT NULL),
  CHECK (origin <> 'simulation' OR dataset_id IS NULL)
);
CREATE INDEX plot_site_idx ON plot (site_id);

CREATE TABLE measurement (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id     bigint NOT NULL,
  origin      data_origin NOT NULL,
  variable    text NOT NULL,
  value       double precision NOT NULL,
  unit        text NOT NULL,
  method      text NOT NULL,
  measured_at date,
  dataset_id  bigint REFERENCES dataset (id),
  -- A measurement always has the same origin as its plot.
  FOREIGN KEY (plot_id, origin) REFERENCES plot (id, origin)
);
CREATE INDEX measurement_plot_idx ON measurement (plot_id, variable);

CREATE TABLE model_version (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  description text NOT NULL,
  trained_on  bigint[] NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE estimate (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id          bigint NOT NULL,
  origin           data_origin NOT NULL,
  model_version_id bigint NOT NULL REFERENCES model_version (id),
  point            double precision NOT NULL CHECK (point >= 0),
  lower            double precision NOT NULL CHECK (lower >= 0),
  level            double precision NOT NULL CHECK (level > 0 AND level < 1),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (lower <= point),
  -- Simulated plots may be estimated for display, but credit_unit rejects them.
  FOREIGN KEY (plot_id, origin) REFERENCES plot (id, origin),
  UNIQUE (id, plot_id, origin)
);

CREATE TABLE calibration (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  site_id          bigint NOT NULL REFERENCES site (id),
  model_version_id bigint NOT NULL REFERENCES model_version (id),
  coverage         double precision NOT NULL CHECK (coverage BETWEEN 0 AND 1),
  haircut          double precision NOT NULL CHECK (haircut BETWEEN 0 AND 1),
  n_plots          integer NOT NULL CHECK (n_plots >= 0),
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE consent (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id       bigint NOT NULL REFERENCES plot (id),
  status        consent_status NOT NULL,
  benefit_share double precision NOT NULL CHECK (benefit_share BETWEEN 0 AND 1),
  recorded_at   timestamptz NOT NULL DEFAULT now(),
  evidence_ref  text NOT NULL
);

CREATE TABLE credit_unit (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id     bigint NOT NULL,
  origin      data_origin NOT NULL,
  estimate_id bigint NOT NULL,
  consent_id  bigint REFERENCES consent (id),
  state       unit_state NOT NULL DEFAULT 'proposed',
  quantity    double precision NOT NULL CHECK (quantity >= 0),
  unit        text NOT NULL DEFAULT 'tCO2e' CHECK (unit = 'tCO2e'),
  -- A credit never rests on simulated data.
  CHECK (origin <> 'simulation'),
  -- Issuing or retiring needs recorded consent.
  CHECK (state NOT IN ('issued', 'retired') OR consent_id IS NOT NULL),
  FOREIGN KEY (estimate_id, plot_id, origin) REFERENCES estimate (id, plot_id, origin)
);
CREATE INDEX credit_unit_plot_idx ON credit_unit (plot_id);

CREATE TABLE ledger_batch (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  merkle_root char(64) NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entry (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id   bigint NOT NULL REFERENCES credit_unit (id),
  payload   jsonb NOT NULL,
  prev_hash char(64) NOT NULL UNIQUE,
  hash      char(64) NOT NULL UNIQUE,
  batch_id  bigint REFERENCES ledger_batch (id)
);
CREATE INDEX ledger_entry_unit_idx ON ledger_entry (unit_id);

-- The ledger is append-only. The only allowed change is attaching an entry to a batch once.
CREATE FUNCTION ledger_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'ledger entries cannot be deleted';
  END IF;
  IF OLD.batch_id IS NOT NULL
     OR (to_jsonb(NEW) - 'batch_id') IS DISTINCT FROM (to_jsonb(OLD) - 'batch_id') THEN
    RAISE EXCEPTION 'ledger entries cannot be changed';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER ledger_entry_guard
  BEFORE UPDATE OR DELETE ON ledger_entry
  FOR EACH ROW EXECUTE FUNCTION ledger_entry_guard();
