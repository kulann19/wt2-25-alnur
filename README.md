# WT2 – Variant 25: City Bike Sharing

**Assignment 3 – PostgreSQL and external API integration**

Student: Kulan Alnur · Student ID: 253241 · Group: SE-2524

An Express 5 application for a city bike sharing service: stations, bikes and rides.
It has the server-rendered pages from Assignment 2 and a JSON API. Data is stored in PostgreSQL.
Data about real bike networks comes from the public [CityBikes API](https://docs.citybik.es/api/).

## How to run

Requirements: Node.js 22 or newer, PostgreSQL 14 or newer.

1. Create two empty databases (pgAdmin or psql):

   ```sql
   CREATE DATABASE bikesharing;
   CREATE DATABASE bikesharing_test; -- only for npm test
   ```

2. Install the project:

   ```bash
   git clone https://github.com/kulann19/wt2-25-alnur.git
   cd wt2-25-alnur
   npm install
   ```

3. Copy `.env.example` to `.env` and write your PostgreSQL password in it.

4. Create the tables, add the data and start:

   ```bash
   npm run db:setup
   npm start
   ```

Open http://localhost:3000.

| Command | What it does |
|---|---|
| `npm run db:setup` | runs `db/schema.sql` and `db/seed.sql`; **old data is deleted** |
| `npm start` / `npm run dev` | starts the server / with auto-restart |
| `npm test` | runs the tests on `TEST_DATABASE_URL` |
| `npm run start:broken-api` | second server on port 3001 with a wrong CityBikes address, for the 502 test |

## ER diagram

```mermaid
erDiagram
    STATIONS ||--o{ BIKES : "stores (1:N)"
    BIKES ||--o{ RIDES : "is used in (1:N)"
    STATIONS ||--o{ RIDES : "start of (1:N)"
    STATIONS |o--o{ RIDES : "end of (1:N)"

    STATIONS {
        uuid id PK
        text name UK "unique, any letter case"
        text address
        integer capacity "1-100"
        integer available_bikes "0-capacity"
        text status "active, maintenance, closed"
        date opened_at
        text description "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    BIKES {
        uuid id PK
        text code UK "KB-001"
        text model
        text status "available, in_use, maintenance"
        uuid station_id FK "NULL when not at a station"
        timestamptz created_at
    }
    RIDES {
        uuid id PK
        uuid bike_id FK
        uuid start_station_id FK
        uuid end_station_id FK "NULL while active"
        text rider_name
        text plan
        timestamptz started_at
        timestamptz ended_at "NULL while active"
        numeric distance_km "NULL while active"
        integer cost "tenge, NULL while active"
        timestamptz created_at
    }
```

- **1:N** stations → bikes: a station has many bikes, a bike stands at one station or at none.
- **M:N** bikes ↔ stations through `rides`: one bike starts from many stations, one station sends out many bikes.

`available_bikes` could be counted from `bikes`. It is a separate column because the form from
Assignment 2 edits it. Transactions change it together with `bikes`. If it is edited by hand in the
form, it can differ from the number of rows in `bikes`.

## ON DELETE choices

| Foreign key | ON DELETE | Why |
|---|---|---|
| bikes.station_id | RESTRICT | Bikes are real property. First move the bikes, then delete the station. |
| rides.bike_id | RESTRICT | With CASCADE the ride history and the revenue would disappear with the bike. |
| rides.start_station_id | RESTRICT | The report groups rides by this station. |
| rides.end_station_id | RESTRICT | SET NULL would make a finished ride without an end, and the CHECK does not allow it. |

## Database rules

- CHECK: capacity 1–100; `available_bikes` from 0 to capacity; lists of statuses and plans; `ended_at >= started_at`;
  cost ≥ 0; a bike is available only when it stands at a station; a finished ride has all its values.
- UNIQUE: station name, bike code, one active ride per bike.
- Indexes: every foreign key, and a trigram index (`pg_trgm`) for the search with `ILIKE '%text%'`.

## Why pg and not Sequelize

I use **pg** with parameterized queries. There are only three tables, and the transaction, the report and the JOIN
are easier to read and explain as SQL. The minus: column names are mapped to camelCase by hand.

## JSON API

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/stations?q=&status=&sort=&order=&page=&limit=` | 200, `{ data, meta }` | 400 |
| GET | `/api/stations/:id` | 200, station with `bikes` | 400, 404 |
| GET | `/api/stations/:id?include=external` | 200, also with `external` | 400, 404, 502, 504 |
| POST | `/api/stations` | 201 + `Location` | 400, 409 |
| PUT | `/api/stations/:id` | 200 | 400, 404, 409 |
| DELETE | `/api/stations/:id` | 204 | 400, 404, 409 (has bikes or rides) |
| GET | `/api/stations/:id/bikes` | 200, array | 400, 404 |
| POST | `/api/stations/:id/bikes` | 201 | 400, 404, 409 (code exists or no free docks) |
| POST | `/api/rides` | 201 + `Location`, starts a ride | 400, 409 |
| GET | `/api/rides/:id` | 200 | 400, 404 |
| POST | `/api/rides/:id/finish` | 200, ends the ride | 400, 404, 409 |
| GET | `/api/reports/station-revenue?from=&to=` | 200, array | 400 |
| GET | `/api/external/citybikes?q=velobike` | 200 | 400, 404, 502, 504 |
| GET | `/api/calculate?minutes=&plan=&distance=` | 200 | 400 |

`sort`: name, capacity, availableBikes, openedAt. `limit`: 1–50, default 10.

Error example: `{ "error": "NotFound", "message": "Station not found" }`

| PostgreSQL code | HTTP |
|---|---|
| 23505 unique violation | 409 |
| 23503 foreign key violation (23001 in PostgreSQL 18) | 409 for delete, 400 for an unknown reference |
| 23514 check violation | 400 |
| 22P02 invalid syntax, for example a bad UUID | 400 |

One exception: when the end station is full, the CHECK error becomes 409 with a clear message.

## Pages

The pages from Assignment 2 work as before: `/`, `/stations` (list, create, edit, delete), `/calculator`, `/about`.
The details page also shows the bikes of the station.

## Transaction

`POST /api/rides/:id/finish` with `{ "endStationId": "...", "distanceKm": 2.5 }`. In `services/rides.service.js`:

1. `BEGIN`, then lock the ride and the end station with `SELECT ... FOR UPDATE`.
2. `UPDATE rides` – end time, end station, distance, cost (tariffs from the calculator).
3. `UPDATE bikes` – the bike is available at the end station.
4. `UPDATE stations` – `available_bikes + 1`.
5. `COMMIT`.

If the end station is full, step 4 breaks the CHECK `stations_bikes_fit_capacity`. `ROLLBACK` cancels steps 2 and 3:
the ride is still active. The Postman folder "3 Rides (transaction)" shows this.

Starting a ride and adding a bike to a station are transactions too.

## Report

`GET /api/reports/station-revenue?from=2026-11-01&to=2026-11-30` – finished rides, revenue, distance and average time
for every start station. Both dates are optional and included. `$1` and `$2` are `from` and `to`.

```sql
SELECT s.id AS "stationId", s.name AS "stationName",
       count(r.id)::int AS "ridesCount",
       coalesce(sum(r.cost), 0)::int AS "revenueKzt",
       coalesce(sum(r.distance_km), 0) AS "totalKm",
       coalesce(round(avg(extract(epoch FROM r.ended_at - r.started_at) / 60), 1), 0) AS "averageMinutes"
FROM stations s
LEFT JOIN rides r
  ON r.start_station_id = s.id
 AND r.ended_at IS NOT NULL
 AND ($1::date IS NULL OR r.started_at >= $1::date::timestamp AT TIME ZONE 'Asia/Almaty')
 AND ($2::date IS NULL OR r.started_at < ($2::date + 1)::timestamp AT TIME ZONE 'Asia/Almaty')
GROUP BY s.id, s.name
ORDER BY "revenueKzt" DESC, "ridesCount" DESC, s.name
```

## External API: CityBikes

`services/citybikes.client.js` calls `GET {CITYBIKES_BASE_URL}/networks/{id}`. A key is not required.
Example ids: `velobike` (Astana), `bicing` (Barcelona), `divvy` (Chicago).

- Returned fields: `networkId, name, city, country, stationsCount, freeBikes, emptySlots, occupancyPercent, fetchedAt`.
- Computed on our server: `stationsCount`, `freeBikes`, `emptySlots` (totals of all stations) and `occupancyPercent`.
- Timeout: 5 seconds. Wrong id → 400 without a request, not found → 404, bad answer → 502, timeout → 504.
- Cache: 10 minutes in memory. The header `X-Cache` is `MISS` or `HIT`.
- Enrichment on read: `GET /api/stations/:id?include=external` adds the network from `CITYBIKES_NETWORK`.

## Postman

Import both files from `postman/`, choose the environment and run the collection from top to bottom.
For the 502 test run `npm run start:broken-api` in a second terminal. The collection creates its own records;
`npm run db:setup` returns the start data.

## Structure

```
app.js          creates and exports the app
server.js       starts the server, closes the pool on SIGINT / SIGTERM
db/             schema.sql, seed.sql, pool, transaction helper
scripts/        db:setup and start:broken-api
routes/         URL -> middleware and controller
controllers/    req and res, choose HTML or JSON
services/       business rules, transactions, CityBikes client
models/         SQL queries, one repository per table and one for the report
middlewares/    logger, validate, load-item, not-found, error-handler
schemas/        validation rules, also used for HTML attributes
views/ public/  EJS templates, css, client-side js
lib/            config, calculator from A1, error classes, database errors
tests/          tests for the pages, the API and the calculator
postman/        collection and environment
```

## What changed in the code of Assignment 2

- Search, sort and pagination moved from the service to SQL. The service does not read the whole table now.
- The controller got JSON answers for POST, PUT and DELETE, and `{ data, meta }` for the list. The API of A3 requires it.
- `validate` accepts numbers, because JSON has real numbers and forms have only strings.
- A wrong id format is now 400 (it was 404). An id that does not exist is still 404.

## Screenshots

List with filters

![List](docs/screenshots/list-filters.png)

Form with errors

![Form with errors](docs/screenshots/form-errors.png)

Details

![Details](docs/screenshots/details.png)

404 page

![404](docs/screenshots/404.png)

`<script>` test: the name is shown as text and no alert appears

![Script test](docs/screenshots/script-test.png)

Calculator

![Calculator](docs/screenshots/calculator.png)
