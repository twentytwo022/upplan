# UPPLAN — Trading Discipline & Accountability Platform

UPPLAN is a full-stack trading journal that turns a trader's written plan into live accountability: accounts with risk rules, trade logging, rule-compliance evaluation, weighted discipline scoring, alerts, reports, manager coaching, and an admin console.

This package contains a production Express API, a React/Vite frontend, demo seed data, and a Render blueprint.

---

## 1. Demo access

The server seeds demo data automatically on first boot when `MONGO_URI` is reachable.

| Role | Email | Password |
| --- | --- | --- |
| Trader (main demo) | `demo@upplan.app` | `Demo1234!` |
| Trade Manager | `manager@upplan.app` | `Demo1234!` |
| Admin | `admin@upplan.app` | `Demo1234!` |

You can also click **Explore the live demo** on the login screen; it signs in as the trader.

### Suggested 5-minute demo path

1. **Command Center** — review discipline score, equity curve, alerts, and violations.
2. **Trading Accounts** — inspect the seeded FTMO Challenge account and its risk plan.
3. **Trade Journal** — log a manual trade or upload any image. If trade fields are left blank, demo OCR simulation generates a realistic trade, evaluates it against the plan, and updates the score.
4. **Discipline Score** — view the five weighted categories, weekly trend, violations, warnings, and event ledger.
5. **Performance** — generate a monthly report and export it as JSON.
6. **Coach Chat** — ask about "revenge trading", "risk", "drawdown", or "plan" to see scripted AI guidance.
7. **Alerts** — filter critical/high notifications and mark them read.
8. **Settings** — switch demo plans; no payment is processed.
9. Log in as `manager@upplan.app` to review the assigned trader, or `admin@upplan.app` to view the platform console and audit trail.

The deployable archive is `upplan-deploy.zip` in the parent folder. It contains source, lockfiles, `client/dist`, `render.yaml`, and this guide, but excludes `node_modules`, `.env`, and uploaded files.

---

## 2. Deploy to Render

### Option A — Blueprint (recommended)

1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint** and select that repository.
3. Render reads `render.yaml` and creates the `upplan` web service.
4. Add these environment variables when prompted:
   - `MONGO_URI` — your MongoDB Atlas connection string.
   - `CLIENT_URL` — the Render service URL, e.g. `https://upplan.onrender.com`.
5. Deploy. Render runs `npm run build`, then `npm start`.

### Option B — Manual web service

Use these settings:

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Root directory | project root |
| Build command | `npm run build` |
| Start command | `npm start` |
| Health check path | `/health` |

Set the same environment variables as Option A.

### MongoDB

Render does not provide a managed MongoDB database. Use MongoDB Atlas (or any MongoDB-compatible URI):

1. Create a free Atlas cluster.
2. Create a database user.
3. Allow network access from Render's egress IPs (or `0.0.0.0/0` for a quick demo).
4. Copy the connection string into `MONGO_URI`.

The API automatically calls the demo seeder on startup. If the demo user already exists, it only ensures the demo account remains on the Pro plan.

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGO_URI` | Yes in production | `mongodb://localhost:27017/upplan` | MongoDB connection string |
| `JWT_SECRET` | Yes in production | dev fallback | Access-token signing key |
| `JWT_REFRESH_SECRET` | Yes in production | dev fallback | Refresh-token signing key |
| `CLIENT_URL` | No | `http://localhost:5173` | Local CORS origin; set to Render URL in production |
| `NODE_ENV` | No | `development` | Set to `production` on Render |
| `PORT` | No | `5000` | Render supplies this automatically |
| `DEMO_MODE` | No | `true` | Enables simulated screenshot extraction |
| `APP_NAME` | No | `Upplan` | Display name in health endpoint/logs |

In production the API also serves `client/dist`, so one Render web service hosts both the frontend and backend.

---

## 3. Local development

Requires Node.js 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
cp .env.example .env
# edit .env with your MongoDB URI and secrets
npm run build
npm start
```

Open `http://localhost:5000`.

For hot reload with separate frontend/backend servers:

```bash
# Terminal 1
npm run dev

# Terminal 2
cd client && npm run dev
```

Use the root scripts (or `cd` into a package) rather than `npm install --prefix <dir>`. Because the parent project is also named `upplan`, running npm from the parent with a prefix can make npm add the parent package as a local dependency.

Frontend: `http://localhost:5173`  
API: `http://localhost:5000/api/v1`

Root scripts:

| Script | Action |
| --- | --- |
| `npm run install:all` | Install server and client dependencies |
| `npm run build` | Install dependencies and build the React app |
| `npm start` | Start the production Express server |
| `npm run dev` | Start the server with `node --watch` |
| `npm run seed` | Run the demo seeder directly |

---

## 4. Architecture

```text
upplan/
├── client/                 React + Vite frontend
│   ├── src/pages/          Login, Dashboard, Accounts, Journal, Discipline,
│   │                       Reports, Chat, Notifications, Settings, Manager, Admin
│   ├── src/components/     Layout, UI primitives, Toast
│   └── dist/               Production build (served by Express in production)
├── server/
│   └── src/
│       ├── routes/         Auth, accounts, risk plans, trades, violations,
│       │                   discipline, reports, chat, managers, notifications,
│       │                   subscriptions, admin, dashboard
│       ├── services/       Rule compliance, discipline scoring, notifications
│       ├── models/         Mongoose schemas
│       ├── utils/          Auth helpers, scoring math, error handling
│       ├── seed.js         Demo data
│       └── index.js        Express app entrypoint
├── render.yaml             Render blueprint
└── package.json            Root scripts
```

### Core engines

- **Rule compliance** — evaluates per-trade risk, daily risk, trade count, lot size, session/hours, stop loss, R:R, weekend/news rules, revenge trading, consecutive losses, and prop drawdown limits.
- **Discipline score** — weighted weekly score: Risk 35%, Execution 25%, Journal 15%, Consistency 15%, Emotional 10%. Tiers: Elite, Good, Warning, High Risk, Critical.
- **Notifications** — template/rule-driven alerts with priority and channel metadata.
- **Reports** — persisted profitability, consistency, symbol, and behavioral metrics with chart data.
- **Chat** — scripted AI accountability coach plus human manager rooms.

---

## 5. API summary

Base path: `/api/v1`

Health: `GET /health`, `GET /api/health`

Notable endpoints:

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`
- `GET /dashboard`
- `GET|POST /accounts`, `GET /accounts/:id`
- `GET|POST /risk-plans/:accountId`
- `GET|POST /trades/:accountId`, `POST /trades/:accountId/upload`, `GET /trades/:accountId`
- `GET /violations/:accountId`, `PATCH /violations/:id/dispute`, `PATCH /violations/:id/annul`
- `GET /discipline/:accountId/current`, `/history`, `/events`
- `GET /reports/:accountId`, `POST /reports/:accountId/generate`
- `GET /chat/rooms`, `GET|POST /chat/rooms/:roomId/messages`
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
- `GET /managers/assigned-traders`, `GET /managers/:traderId/summary`
- `GET /admin/overview`, `GET /admin/actions`, `POST /managers/assignments`
- `POST /subscriptions/upgrade`, `POST /subscriptions/cancel`

---

## 6. Demo/simplified integrations

These areas are intentionally simplified so the app is immediately demoable:

- **Screenshot OCR** — with `DEMO_MODE=true`, uploads with blank trade fields generate realistic simulated trade data. Provide fields manually to override.
- **MT4/5 sync** — webhook endpoint accepts trade payloads; no broker integration is included.
- **Payments** — checkout is a stub; plan upgrades update the user immediately without charging.
- **SMS/email/push** — notification records are created with channel metadata; no external delivery provider is configured.
- **AI chat** — deterministic keyword-based coaching replies, with human manager rooms backed by MongoDB.
- **Uploads** — stored on the local filesystem under `uploads/`. Render's filesystem is ephemeral, so uploads do not survive redeploys; use object storage for production persistence.

---

## 7. Notes

- Demo data is seeded only when `demo@upplan.app` does not exist, so restarts do not duplicate records.
- Render free services sleep after inactivity; the first request after sleep may take a few seconds.
- Change both JWT secrets before exposing the app publicly.
- The production build is already included in `client/dist` in this package; Render rebuilds it from source during deploy.
- `npm audit` reports advisories whose fixes require major upgrades (Mongoose 9, Vite 8, React Router 7). This verified build keeps the compatible major versions; review and upgrade before production hardening.
