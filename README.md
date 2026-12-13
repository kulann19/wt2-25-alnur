# WT2 – Variant 25: City Bike Sharing

**Assignment 1 – Server-Side Programming Fundamentals with Node.js**

Student: Kulan Alnur · Student ID: YOUR_STUDENT_ID · Group: SE-2524

A small web service written with the built-in `http` module only (no Express, no dependencies).
The user enters ride minutes, a plan and a distance. The server validates the data, calculates
the fare for every plan, finds the cheapest plan and the CO₂ saved, stores the result in
`data/history.json` and returns an HTML page or JSON.

## Calculator (variant 25)

| Plan | Rule |
|---|---|
| Pay-as-you-go | 200 KZT unlock + 30 KZT/min |
| Day pass | first 60 min free, then 20 KZT/min |
| Subscription | first 45 min free, then 15 KZT/min |

CO₂ saved = distance × 120 g.

Category (how much more the chosen plan costs than the cheapest one):

| Overpay | Category | Colour |
|---|---|---|
| 0 KZT | optimal | green |
| 1–500 KZT | acceptable | yellow |
| more than 500 KZT | overpaying | red |

## Input limits (same on client and server)

| Field | Rule |
|---|---|
| minutes | whole number, 1–1440 |
| plan | `pay-as-you-go`, `day-pass` or `subscription` |
| distance | number with at most one decimal, 0.1–100 km |

## How to install and run

Requirements: Node.js 24 LTS or newer.

```bash
git clone https://github.com/kulann19/wt2-25-alnur.git
cd wt2-25-alnur
npm install
npm test
npm start
```

Open http://localhost:3000

Development mode with auto-restart: `npm run dev`

## Environment variables

| Variable | Default | Description |
|---|---|---|
| PORT | 3000 | Port of the HTTP server |

See `.env.example`.

## Endpoints

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` | – | 200 HTML form | – |
| GET | `/style.css` | – | 200 text/css | – |
| POST | `/calculate` | form body: minutes, plan, distance | 200 HTML result | 400 HTML form with errors, 413 if body > 10 KB |
| GET | `/api/calculate` | query: minutes, plan, distance | 200 JSON result | 400 JSON ValidationError |
| GET | `/api/history` | `?limit=` 1–100 (default 20) | 200 JSON array, newest first | 400 invalid limit |
| DELETE | `/api/history` | – | 204 empty body | – |
| GET | `/api/history.csv` | – | 200 CSV file | – |
| GET | `/about` | – | 200 HTML | – |
| any | unknown path | – | – | 404 HTML (JSON for `/api/...`) |
| wrong method | known path | – | – | 405 with `Allow` header |

Example: `GET /api/calculate?minutes=120&plan=subscription&distance=20`

```json
{
  "input": { "minutes": 120, "plan": "subscription", "distance": 20 },
  "result": {
    "fares": { "pay-as-you-go": 3800, "day-pass": 1200, "subscription": 1125 },
    "selectedPlan": "subscription",
    "cheapestPlan": "subscription",
    "overpay": 0,
    "category": "optimal",
    "co2SavedGrams": 2400
  },
  "calculatedAt": "2026-12-13T07:57:51.585Z"
}
```

## Project structure

```
server.js              server, route table, logging, errors
lib/calculator.js      pure function: input -> result
lib/validate.js        validation, returns { ok, values, errors }
lib/storage.js         history.json with fs/promises and a write queue
lib/http-utils.js      sendHtml, sendJson, readBody, parseQuery
lib/pages.js           HTML pages (result, about, errors)
public/index.html      form page
public/style.css       styles
tests/calculator.test.js
```

## Screenshots

| Form | Result |
|---|---|
| ![Form](docs/screenshots/form.png) | ![Result](docs/screenshots/result.png) |

| 400 page | Postman /api/calculate |
|---|---|
| ![400](docs/screenshots/error-400.png) | ![Postman](docs/screenshots/postman.png) |

## Decisions

The calculator is a pure function, so it is easy to test and can be reused in A2 without changes.
The variant gives no price for the day pass or the subscription, so they are treated as free and
pay-as-you-go is never the cheapest plan; to still show a useful result, the category compares the
chosen plan with the cheapest one. When two plans cost the same, the plan that comes first in the
list is shown as the cheapest. Writes to `history.json` go through a promise queue, so two requests
at the same time do not overwrite each other. Routes are stored in a `Map`, so 404 and 405 are
handled in one place.
