-- Price talks before a purchase. A buyer either takes the asking price or offers their own; the
-- landowner accepts, answers with one counter price, or refuses; the buyer answers a counter.
-- Once a price is agreed, the buyer pays and the landowner confirms, as before. A talk that
-- nobody answers in time ends by itself and the unit is open to buy again.
CREATE TABLE haggle (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id      bigint NOT NULL REFERENCES credit_unit (id),
  buyer_id     uuid NOT NULL REFERENCES app_user (id),
  status       text NOT NULL CHECK (status IN ('open', 'agreed', 'paid', 'sold', 'ended')),
  -- Who has to answer next while the talk is open.
  turn         text CHECK (turn IN ('seller', 'buyer')),
  currency     text NOT NULL CHECK (currency IN ('BDT', 'USD')),
  country      text NOT NULL DEFAULT '',
  buyer_price  numeric(14, 2) CHECK (buyer_price > 0),
  seller_price numeric(14, 2) CHECK (seller_price > 0),
  agreed_price numeric(14, 2) CHECK (agreed_price > 0),
  ended_reason text,
  expires_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
-- A unit has at most one live talk or sale at a time.
CREATE UNIQUE INDEX haggle_one_live_idx ON haggle (unit_id)
  WHERE status IN ('open', 'agreed', 'paid', 'sold');
CREATE INDEX haggle_buyer_idx ON haggle (buyer_id);

-- Everything said in a talk, kept for the administrator.
CREATE TABLE haggle_event (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  haggle_id  bigint NOT NULL REFERENCES haggle (id),
  actor_id   uuid REFERENCES app_user (id),
  kind       text NOT NULL,
  amount     numeric(14, 2),
  currency   text,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX haggle_event_haggle_idx ON haggle_event (haggle_id);
