# Architecture

This document maps the reference implementation onto the system design
described in the accompanying thesis, *"Trading Stock Over Digital Site"*
(Chapters 4–5), so the codebase can be read side-by-side with the
requirements analysis and UML diagrams.

## 1. High-level shape

```
Browser (public/) ──HTTP/JSON──▶ Express app (src/app.js)
                                        │
                        ┌───────────────┼────────────────┐
                        ▼               ▼                ▼
                 src/routes/*    src/middleware/*   src/services/*
                 (controllers)   (JWT auth, RBAC)   (trading-signal engine)
                        │
                        ▼
                 src/config/db.js (lowdb JSON store)
                        │
                        ▼
                 src/data/db.json (file-backed persistence)
```

This is the Node/Express equivalent of the thesis's client-server
architecture (§5.3): a stateless REST API server, a persistence layer, and
a thin static frontend — the same separation of concerns as the
Laravel + MySQL stack described in the thesis, implemented with a
JavaScript toolchain so it runs anywhere Node.js runs with zero external
services.

## 2. Entity mapping (thesis Class Diagram → code)

| Thesis entity (Figure 10, §4.8.4) | Code location                         | Notes |
|---|---|---|
| `Users`                | `src/routes/auth.routes.js`, `src/config/db.js` → `data.users` | `role` replaces the separate `Admin` class — a user is `admin \| investor \| beginner`. |
| `Roles` / `Permission` / `permission_has_roles` | `src/middleware/auth.js` (`requireRole`) | Simplified to a single `role` string rather than a full RBAC join table — sufficient for the 3 roles in scope; see §5 "Extending" for how to reintroduce granular permissions. |
| `Currency`              | `src/routes/currency.routes.js` → `data.currencies` | |
| `Courses`               | `src/routes/courses.routes.js` → `data.courses` | `level` field implements "guide beginner users" vs. "direct investor users" (functional requirements §4.5). |
| `Experts`               | `src/routes/experts.routes.js` → `data.experts` | |
| `Recommendations`       | `src/routes/recommendations.routes.js` → `data.recommendations` | |
| `Deposit` / `user_has_deposit` | `src/routes/deposit.routes.js` → `data.deposits` (each deposit carries a `userId` foreign key) | |

## 3. The "AI trading bot" feature

The thesis describes AI-assisted trading recommendations (Chapters 2 and 5).
This implementation ships a **transparent, rule-based signal engine**
(`src/services/tradingSignal.service.js`) rather than a trained ML model:

1. A deterministic, seeded pseudo-random walk stands in for a real price
   history (`generateSeries`).
2. A 5-day / 20-day Simple Moving Average crossover plus a 14-day RSI are
   computed over that series.
3. The two indicators are combined into a `BUY` / `SELL` / `HOLD` signal
   with a naive confidence score and a human-readable explanation.

This keeps the full request → indicator → signal pipeline real and
testable without requiring a licensed market-data subscription. See the
README section **"Extending with a real market-data feed"** for how to
swap in live data from an exchange API without touching the routes layer.

## 4. Request lifecycle (maps to thesis Figure 7/8, Sequence Diagrams)

```
Client            Express route        Middleware           Service/DB
  │  POST /login       │                     │                    │
  │────────────────────▶                     │                    │
  │                    │──find user by email─┼───────────────────▶│
  │                    │◀────────────────────┼────────────────────│
  │                    │──bcrypt.compare()───┤                    │
  │                    │──jwt.sign()─────────┤                    │
  │◀───{token, user}───│                     │                    │
```

Every subsequent authenticated request sends `Authorization: Bearer
<token>`; `requireAuth` verifies and decodes it, `requireRole(...)` then
authorizes it, matching the login → session-check flow in the thesis's
sequence diagrams.

## 5. Extending the reference implementation

- **Swap storage to MySQL** (to match the thesis's original Laravel/MySQL
  stack exactly): replace `src/config/db.js` with a Prisma or Sequelize
  client using the same field names documented in the table above; no
  route file needs to change beyond the import.
- **Extending with a real market-data feed**: replace
  `generateSeries(symbol, basePrice)` in
  `src/services/tradingSignal.service.js` with a fetch to a market-data
  provider (e.g. `GET https://api.coingecko.com/api/v3/coins/{id}/market_chart`),
  map the response to an array of closing prices, and leave `sma()`,
  `rsi()`, and `getSignal()` untouched.
- **Granular RBAC**: reintroduce `roles` / `permission` /
  `permission_has_roles` collections in `db.js` and change
  `requireRole()` to check permission strings instead of a single role
  field, if you need finer-grained admin permissions than the thesis's
  three-role model.
