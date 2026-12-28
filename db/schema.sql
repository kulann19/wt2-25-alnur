-- Creates all tables again. All old data is deleted!
DROP TABLE IF EXISTS rides, bikes, stations;

-- Trigram index: it helps ILIKE '%text%', a normal B-tree index cannot do this.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE stations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  address         text NOT NULL,
  capacity        integer NOT NULL,
  available_bikes integer NOT NULL DEFAULT 0,
  status          text NOT NULL DEFAULT 'active',
  opened_at       date NOT NULL,
  description     text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT stations_name_length CHECK (char_length(name) BETWEEN 3 AND 100),
  CONSTRAINT stations_capacity_range CHECK (capacity BETWEEN 1 AND 100),
  CONSTRAINT stations_bikes_fit_capacity CHECK (available_bikes BETWEEN 0 AND capacity),
  CONSTRAINT stations_status_values CHECK (status IN ('active', 'maintenance', 'closed'))
);

-- 'KBTU Campus' and 'kbtu campus' are the same name
CREATE UNIQUE INDEX stations_name_unique ON stations (lower(name));
CREATE INDEX stations_search_idx ON stations
  USING gin (name gin_trgm_ops, address gin_trgm_ops, description gin_trgm_ops);

-- 1:N  one station has many bikes, a bike stands at one station or at none
CREATE TABLE bikes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code       text NOT NULL,
  model      text NOT NULL,
  status     text NOT NULL DEFAULT 'available',
  station_id uuid REFERENCES stations (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT bikes_code_unique UNIQUE (code),
  CONSTRAINT bikes_code_format CHECK (code ~ '^[A-Z]{2}-[0-9]{3,5}$'),
  CONSTRAINT bikes_status_values CHECK (status IN ('available', 'in_use', 'maintenance')),
  -- a bike is available only when it stands at a station
  CONSTRAINT bikes_place_matches_status CHECK ((status = 'available') = (station_id IS NOT NULL))
);

CREATE INDEX bikes_station_id_idx ON bikes (station_id);

-- M:N  link table between bikes and stations: one bike starts from many
-- stations, one station sends out many bikes
CREATE TABLE rides (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bike_id          uuid NOT NULL REFERENCES bikes (id) ON DELETE RESTRICT,
  start_station_id uuid NOT NULL REFERENCES stations (id) ON DELETE RESTRICT,
  end_station_id   uuid REFERENCES stations (id) ON DELETE RESTRICT,
  rider_name       text NOT NULL,
  plan             text NOT NULL,
  started_at       timestamptz NOT NULL DEFAULT now(),
  ended_at         timestamptz,
  distance_km      numeric(4, 1),
  cost             integer, -- tenge
  created_at       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT rides_plan_values CHECK (plan IN ('pay-as-you-go', 'day-pass', 'subscription')),
  CONSTRAINT rides_time_order CHECK (ended_at >= started_at),
  CONSTRAINT rides_distance_range CHECK (distance_km BETWEEN 0.1 AND 100),
  CONSTRAINT rides_cost_not_negative CHECK (cost >= 0),
  -- an active ride has none of these four values, a finished ride has all of them
  CONSTRAINT rides_finished_completely CHECK (
    num_nulls(ended_at, end_station_id, distance_km, cost) IN (0, 4)
  )
);

CREATE INDEX rides_bike_id_idx ON rides (bike_id);
CREATE INDEX rides_start_station_id_idx ON rides (start_station_id);
CREATE INDEX rides_end_station_id_idx ON rides (end_station_id);
-- one bike cannot have two active rides
CREATE UNIQUE INDEX rides_one_active_per_bike ON rides (bike_id) WHERE ended_at IS NULL;
