# Digital Site — Crypto Trading Education & Advisory Platform

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Tests](https://img.shields.io/badge/tests-passing-brightgreen)](#testing)

A fully working reference implementation of **Digital Site**, the platform
designed in the graduation thesis *"Trading Stock Over Digital Site
(Evaluation – Advice – Learning)"*. It provides a REST API and a minimal
web client for cryptocurrency-trading education: course content for
beginners and investors, certified-expert advisory content, curated
recommendations, portfolio deposit tracking, and an explainable, rule-based
trading-signal engine.

> **Companion codebase, not the original submission.** The thesis
> describes a Laravel/MySQL implementation. This repository is a
> from-scratch, dependency-light Node.js/Express implementation that maps
> onto the same requirements, class diagram, and database schema (see
> [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)) so it can be run,
> graded, and extended without a PHP toolchain. It is intended as a
> practical, runnable artifact to accompany the written thesis.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Usage](#usage)
- [Demo accounts](#demo-accounts)
- [API reference](#api-reference)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Important disclaimers](#important-disclaimers)
- [Roadmap / extending this project](#roadmap--extending-this-project)
- [License](#license)

---

## Features

- **Authentication & roles** — JWT-based register/login with three roles
  (`admin`, `investor`, `beginner`), bcrypt password hashing, and
  role-guarded routes (mirrors thesis §4.5 functional requirements).
- **Currency tracking** — CRUD for tracked currencies (admin-managed),
  public read access for all visitors.
- **Rule-based trading-signal engine** — an explainable BUY/SELL/HOLD
  signal per currency, computed from a 5/20-day SMA crossover and a
  14-day RSI over a reproducible simulated price series (see
  [Important disclaimers](#important-disclaimers)).
- **Course catalog** — beginner- and investor-tier educational content,
  filterable by level, matching the thesis's "Beginners Academy" /
  "Investment Academy" split.
- **Expert advisory profiles & recommendations** — admin-curated content
  surfaced to all users.
- **Deposit / portfolio tracking** — authenticated users can record
  deposits; scoped so users only see their own, while admins get an
  aggregate view.
- **Admin dashboard API** — user management (list/edit role/delete) and
  platform-wide statistics.
- **Zero external services required** — a pure-JS, file-backed JSON
  database (lowdb) means `npm install && npm start` works with no MySQL,
  Docker, or cloud account.
- **Minimal built-in web client** — a dependency-free HTML/CSS/vanilla-JS
  frontend in `public/` that exercises every API endpoint, so you can
  demo the whole platform in a browser with no build step.
- **Automated tests** — 7 integration tests covering auth, RBAC, the
  signal engine, and deposits, using Node's built-in test runner (no
  extra test framework dependency).

## Architecture

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for a full
request-lifecycle diagram and a table mapping every entity in the thesis's
class diagram (Figure 10, §4.8.4) onto the code in this repository.

**Stack:** Node.js + Express 5 · lowdb (JSON file persistence) · JWT
(`jsonwebtoken`) · `bcryptjs` · `express-validator` · vanilla JS/HTML/CSS
frontend, no build step.

## Prerequisites

- **Node.js ≥ 18** (Node 20/22 recommended — this repo uses native ESM
  and the built-in `node --test` runner)
- **npm** ≥ 9 (ships with Node)
- No database server, no Docker, and no paid API keys are required to run
  the full demo.

Check your versions:

```bash
node -v
npm -v
```

## Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/digital-site.git
cd digital-site

# 2. Install dependencies
npm install

# 3. Create your local environment file
cp .env.example .env
# then open .env and replace JWT_SECRET with a long random string

# 4. (Optional) seed / reset the demo database explicitly
npm run seed
```

> The server also auto-seeds an empty database on first boot, so step 4 is
> optional — it's provided for explicitly resetting data during a demo.

## Usage

### Start the server

```bash
npm start          # production mode
npm run dev         # auto-restarts on file changes (Node's --watch)
```

You should see:

```
Digital Site API listening on http://localhost:3000
Health check:            http://localhost:3000/api/health
Demo frontend:           http://localhost:3000/
```

Open **http://localhost:3000** in a browser for the built-in demo client,
or start making API calls directly, e.g.:

```bash
curl http://localhost:3000/api/currencies
```

### Configuration

All configuration lives in `.env` (see `.env.example`):

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port the server listens on |
| `NODE_ENV` | `development` | `development` \| `production` \| `test` |
| `JWT_SECRET` | — | **Required.** Secret used to sign auth tokens — set a long random value |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `DB_FILE` | `./src/data/db.json` | Path to the JSON data file |

## Demo accounts

The auto-seed creates two accounts so you can explore both roles
immediately:

| Role  | Email                       | Password       |
|-------|------------------------------|----------------|
| admin | `admin@digitalsite.test`    | `Admin@12345`  |
| beginner | `beginner@digitalsite.test` | `Demo@12345` |

## API reference

Base URL: `http://localhost:3000/api`

All authenticated endpoints require an `Authorization: Bearer <token>`
header, obtained from `/auth/login` or `/auth/register`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET  | `/health` | — | Liveness check |
| POST | `/auth/register` | — | Create an account (`beginner` or `investor`) |
| POST | `/auth/login` | — | Log in, receive a JWT |
| GET  | `/auth/me` | user | Get the current user's profile |
| GET  | `/currencies` | — | List tracked currencies |
| GET  | `/currencies/:symbol/signal` | — | Get a BUY/SELL/HOLD trading signal |
| POST | `/currencies` | admin | Add a tracked currency |
| PATCH | `/currencies/:id` | admin | Update a currency |
| DELETE | `/currencies/:id` | admin | Remove a currency |
| GET  | `/courses?level=` | — | List courses, optionally filtered by `beginner`/`investor` |
| GET  | `/courses/:id` | — | Get a single course |
| POST | `/courses` | admin | Create a course |
| PATCH | `/courses/:id` | admin | Update a course |
| DELETE | `/courses/:id` | admin | Delete a course |
| GET  | `/experts` | — | List certified experts |
| POST | `/experts` | admin | Add an expert profile |
| DELETE | `/experts/:id` | admin | Remove an expert |
| GET  | `/recommendations` | — | List recommendations (newest first) |
| POST | `/recommendations` | admin | Publish a recommendation |
| DELETE | `/recommendations/:id` | admin | Remove a recommendation |
| GET  | `/deposits` | user | List the current user's deposits |
| POST | `/deposits` | user | Record a new deposit |
| GET  | `/deposits/all` | admin | List every user's deposits |
| GET  | `/admin/users` | admin | List all user accounts |
| PATCH | `/admin/users/:id` | admin | Edit a user's role/profile |
| DELETE | `/admin/users/:id` | admin | Delete a user account |
| GET  | `/admin/stats` | admin | Platform-wide dashboard counters |

### Example: register, then fetch a trading signal

```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Trader","email":"jane@example.com","password":"Password123","role":"investor"}'

# Get a rule-based signal for Bitcoin
curl http://localhost:3000/api/currencies/BTC/signal
```

Response:

```json
{
  "data": {
    "symbol": "BTC",
    "lastPrice": 67387.01,
    "indicators": { "sma_fast_5d": 66687.52, "sma_slow_20d": 63874.72, "rsi_14d": 68.04 },
    "signal": "BUY",
    "confidence": 0.6,
    "reasons": ["5-day SMA is above the 20-day SMA (bullish crossover)."],
    "disclaimer": "Educational, rule-based signal generated from a simulated price series. Not financial advice."
  }
}
```

## Testing

```bash
npm test
```

Runs 7 integration tests (Node's built-in test runner, no extra
dependency) against a real in-process server instance and an isolated
temporary database file — covering health checks, the signal engine, the
full register→login→me auth flow, role-based authorization (admin vs.
investor), and deposit scoping.

## Project structure

```
digital-site/
├── server.js                      # Entry point
├── src/
│   ├── app.js                     # Express app assembly & route mounting
│   ├── config/db.js               # lowdb persistence layer + demo seed data
│   ├── middleware/auth.js         # JWT verification + role guard
│   ├── routes/                    # One file per resource (see API reference)
│   ├── services/
│   │   └── tradingSignal.service.js  # SMA/RSI rule-based signal engine
│   ├── utils/seed.js              # Standalone `npm run seed` script
│   └── data/db.json               # Generated at runtime (gitignored)
├── public/                        # Zero-build static demo frontend
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── tests/api.test.js              # Integration test suite
├── docs/ARCHITECTURE.md           # Entity mapping + request-lifecycle diagram
├── .env.example
└── package.json
```

## Important disclaimers

- **This is an educational reference implementation**, built to
  accompany a graduation thesis. It has not undergone a security audit
  and should not be deployed as-is to handle real user funds or PII.
- **The trading-signal engine is not real financial advice** and does
  not connect to live markets by default — it computes standard
  technical-analysis indicators (SMA, RSI) over a *simulated* price
  series so the full pipeline is demonstrable end-to-end without a paid
  market-data subscription. See `docs/ARCHITECTURE.md` for how to wire
  in a real feed.
- **The JSON file database (lowdb) is for development/demo use.** For
  production or multi-instance deployments, migrate to a real RDBMS (the
  thesis's original design used MySQL) — see `docs/ARCHITECTURE.md`.

## Roadmap / extending this project

- [ ] Swap the lowdb store for MySQL/Postgres via Prisma (schema already
      documented in `docs/ARCHITECTURE.md`)
- [ ] Connect `tradingSignal.service.js` to a live market-data API
- [ ] Add refresh tokens / token revocation
- [ ] Add pagination to list endpoints
- [ ] Add an OpenAPI/Swagger spec generated from the route definitions
- [ ] Containerize with Docker + docker-compose

Issues and pull requests are welcome.

## License

Released under the [MIT License](./LICENSE).
