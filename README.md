# WT2 – Variant 25: City Bike Sharing

**Assignment 2 – Express 5 application with MVC architecture**

Student: Kulan Alnur · Student ID: 253241 · Group: SE-2524

A server-rendered web application for managing bike stations: list, details, create, update and
delete. It also has read-only JSON endpoints and the fare calculator from Assignment 1.
Data is stored in `data/stations.json`.

## How to run

Requirements: Node.js 22 or newer.

```bash
git clone https://github.com/kulann19/wt2-25-alnur.git
cd wt2-25-alnur
npm install
npm test
npm start
```

Open http://localhost:3000. Development mode with auto-restart: `npm run dev`.

| Variable | Default | Description |
|---|---|---|
| PORT | 3000 | Port of the HTTP server |
| STATIONS_FILE | data/stations.json | Data file; tests use a temporary copy |

## Main resource: station

| Field | Type | Rule |
|---|---|---|
| id | UUID | created by the server |
| name | string | required, 3–100 characters, unique |
| address | string | required, 5–200 characters |
| capacity | integer | required, 1–100 |
| availableBikes | integer | required, 0–100, not more than capacity |
| status | enum | required: active, maintenance, closed |
| openedAt | date | required, 2010-01-01 – 2030-12-31 |
| description | string | optional, up to 500 characters |
| createdAt, updatedAt | date and time | set by the server |

## Pages

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| GET | `/` | Home | 200 | – |
| GET | `/stations` | List with search, filter, sort, pagination | 200 | 400 |
| GET | `/stations/new` | Empty form | 200 | – |
| POST | `/stations` | Create | 303 to `/stations/:id` | 400, 409 (form with errors) |
| GET | `/stations/:id` | Details | 200 | 404 |
| GET | `/stations/:id/edit` | Filled form | 200 | 404 |
| POST | `/stations/:id` | Update | 303 to `/stations/:id` | 400, 409 (form with errors), 404 |
| POST | `/stations/:id/delete` | Delete after confirmation | 303 to `/stations` | 404 |
| GET | `/calculator` | Fare calculator from A1 | 200 | 400 |
| GET | `/about` | Information about the student | 200 | – |

## JSON endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/stations` | 200, array | 400 |
| GET | `/api/stations/:id` | 200, object | 404 |
| GET | `/api/calculate?minutes=&plan=&distance=` | 200, result | 400 |

Query parameters for `/stations` and `/api/stations`:

| Parameter | Values |
|---|---|
| q | text, searched in name, address and description |
| status | active, maintenance, closed |
| sort | name, capacity, availableBikes, openedAt |
| order | asc, desc |
| page, limit | whole numbers from 1 (limit up to 100) |

Pages show 6 stations by default. The API returns all stations if `limit` is not given.

Error example: `{ "error": "NotFound", "message": "Station not found" }`

## Business rules

They are in `services/stations.service.js`:

1. `availableBikes` cannot be more than `capacity` → **400**. A station cannot hold more bikes than it has docks.
2. The station name must be unique (upper and lower case are the same) → **409 Conflict**.

In both cases the form is shown again with the message and the entered values.

## Structure

```
app.js          creates and exports the app
server.js       starts the server
routes/         URL -> middleware and controller
controllers/    req and res, choose HTML or JSON
services/       business rules, search, filter, sort
models/         reads and writes the JSON file
middlewares/    logger, validate, load-item, not-found, error-handler
schemas/        validation rules, also used for HTML attributes
views/          EJS templates and partials
public/         css and client-side js
lib/            calculator.js from A1, error classes, student data
tests/          calculator tests from A1, tests for pages, API and validator
```

## Decisions

- One schema is used for create, update and the HTML attributes of the form.
- `validate` and the service only create an error. The error handler decides what to send: JSON, the form with messages, or the error page.
- The calculation history from A1 was removed, because A2 does not need it.
- Supertest is a development dependency for tests. Runtime packages are only `express` and `ejs`.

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
