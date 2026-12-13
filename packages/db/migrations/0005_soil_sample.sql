-- Soil cores: one row per plot and depth layer, with the values as published. Loss on
-- ignition is also worked out from the two weights, because in the published plantation file
-- the supplied percentage disagrees with the weights in most rows.
CREATE TABLE soil_sample (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plot_id          bigint NOT NULL,
  origin           data_origin NOT NULL,
  dataset_id       bigint REFERENCES dataset (id),
  code             text NOT NULL,
  layer            smallint NOT NULL CHECK (layer > 0),
  top_cm           double precision NOT NULL CHECK (top_cm >= 0),
  bottom_cm        double precision NOT NULL,
  -- The core was cut from this part of the layer.
  cored_top_cm     double precision NOT NULL,
  cored_bottom_cm  double precision NOT NULL,
  sampled_at       date,
  -- g cm-3
  bulk_density     double precision NOT NULL CHECK (bulk_density > 0),
  dry_mass_g       double precision NOT NULL CHECK (dry_mass_g > 0),
  ash_mass_g       double precision NOT NULL CHECK (ash_mass_g >= 0),
  loi_published    double precision NOT NULL CHECK (loi_published >= 0),
  loi_from_weights double precision
    GENERATED ALWAYS AS (100 * (dry_mass_g - ash_mass_g) / dry_mass_g) STORED,
  CHECK (bottom_cm > top_cm),
  CHECK (cored_top_cm >= top_cm AND cored_bottom_cm <= bottom_cm AND cored_bottom_cm > cored_top_cm),
  CHECK (ash_mass_g <= dry_mass_g),
  CHECK (origin <> 'published_dataset' OR dataset_id IS NOT NULL),
  -- A sample always has the same origin as its plot.
  FOREIGN KEY (plot_id, origin) REFERENCES plot (id, origin),
  UNIQUE (plot_id, layer),
  UNIQUE (dataset_id, code)
);
