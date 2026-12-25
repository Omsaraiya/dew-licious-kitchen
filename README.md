# Dew-licious Kitchen

Responsive ordering storefront and private kitchen dashboard. The repository is organized so UI, API/business rules, and database access can evolve independently.

## Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Storefront | React 18, TypeScript, Vite | Accessible, responsive UI and client-side routes |
| Styling | Tailwind CSS 3 + project CSS | Utility styling and responsive visual components |
| API | Express 4, TypeScript | JSON endpoints, request validation, rate limits and serving the production build |
| Validation | Zod 4 | Runtime environment and checkout validation |
| Database access | Prisma 7 + MySQL adapter | Typed data access and transactions |
| Database | MySQL 14+ | Menu, category, order, and order-item persistence |
| Tests | Node.js test runner | Checkout rules, order transitions, API headers and request handling |

The browser sends API calls to `/api`. During development Vite proxies these requests to Express; in production Express serves the built React app and API from the same origin. Checkout sends product IDs and quantities only. The API reads current prices from MySQL and calculates totals within a serializable transaction.

## Prerequisites

- Node.js 20.19+, 22.12+, or 24+
- MySQL 14+

## Local development

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to a MySQL database and replace `ADMIN_API_KEY` with a unique random value of at least 32 characters. Keep `.env` private; it is ignored by Git.
3. Install packages and generate Prisma Client:

   ```sh
   npm ci
   npm run db:generate
   ```

4. Create/update the local database schema and insert the sample menu:

   ```sh
   npm run db:push
   npm run db:seed
   ```

5. Start the frontend and API:

   ```sh
   npm run dev
   ```

   - Storefront: `http://localhost:5173`
   - Kitchen dashboard: `http://localhost:5173/admin`
   - API liveness: `http://localhost:3001/api/health/live`
   - API/database readiness: `http://localhost:3001/api/health/ready`

The admin key is sent to protected API endpoints in the `x-admin-key` header and stored in the browser's session storage for the current tab session. The dashboard refreshes order data every 30 seconds. The API allows valid forward status transitions and cancellation before dispatch.

## Tests and build

```sh
npm test
npm run build
npm audit
```

`npm run build` regenerates Prisma Client, type-checks and builds the storefront, and compiles the API.

## Production deployment

1. Use a managed MySQL database and set the environment variables below in your hosting provider's secret/configuration manager. Do not copy `.env` into a public image or commit it.
2. Install and build with `npm ci` and `npm run build`.
3. Apply checked-in migrations with `npm run db:migrate:deploy`.
4. Optionally add starter data with `npm run db:seed`.
5. Run `npm start`. The start script selects production mode, serves `dist/` and the API from one origin, and listens on `PORT`.
6. Configure the platform health check to `GET /api/health/ready`. It returns 503 when MySQL is unavailable. `GET /api/health/live` checks only whether the process is responding.
7. Terminate TLS at the hosting platform. If the app is behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the exact number of trusted proxy hops.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | MySQL connection URL; never expose it to Vite/client code |
| `ADMIN_API_KEY` | Yes | Unique random secret, at least 32 characters |
| `PORT` | No | API/web server port; defaults to `3001` |
| `NODE_ENV` | No | Production start command sets `production` automatically |
| `VITE_API_URL` | No | Browser API base URL; keep `/api` for same-origin deployment |
| `CORS_ORIGINS` | No | Comma-separated exact allowed origins only when cross-origin API access is required |
| `TRUST_PROXY_HOPS` | No | Trusted reverse-proxy count; defaults to `0` |

Rate limits use an in-memory store and are appropriate for a single server instance. Use a shared rate-limit store before deploying multiple API instances. The admin key is a small-team shared-secret gate, not individual staff identity management; add proper staff accounts/roles before exposing the dashboard to a larger organization.

## Project layout

```text
prisma/
  migrations/            Versioned MySQL migrations
  schema.prisma          Database models and enums
  seed.ts                Idempotent sample menu seed
server/
  app.ts                 Express middleware, endpoints and production static serving
  config.ts              Validated server environment
  prisma.ts              Prisma/MySQL adapter
  services/              Checkout validation and order-state rules
src/
  components/            Reusable buttons, cards, cart, checkout and admin UI
  services/              Browser API client and local cart persistence
  utils/                 Display formatting
  App.tsx                Storefront, admin and not-found routes
```

Checkout records orders with `PaymentStatus.PENDING`. No payment gateway or payment capture is configured, so connect and verify a payment provider before accepting online payments. Replace the sample contact details, menu imagery, currency/locale, and neighborhood copy with the real business information before launch.
