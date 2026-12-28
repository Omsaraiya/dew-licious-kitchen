# DEW-LICIOUS Café & Kitchen

Dew-licious is a café and kitchen ordering application aligned with the public `@dew.licious_` Instagram profile: everyday café cravings, bites, brews and refreshments. Customers can browse the live menu, build and edit a bag, and place an order. The private kitchen dashboard shows incoming orders and lets authorized staff update menu availability and order status.

The public Instagram profile shown in the audit was `@dew.licious_`, displayed "DEW-LICIOUS", and listed `+91 8180893727`. Exact menu pricing and availability should be confirmed against the business's current Instagram/menu board before production use; the seeded café items are a working portfolio/demo dataset.

Database menu prices are stored as minor units (paise) and the storefront formats them in INR (₹). For example, `15000` paise is displayed as `₹150`.

**Live demo:** [Add deployed URL here](https://example.com)

## Overview

The storefront and kitchen dashboard run as one application: Vite serves the React client during development, while Express serves the API and, in production, the built client.

### Customer features

- Browse categories and available menu items
- Add items to a persistent bag
- Review quantities, update quantities, remove items, and check out
- Submit delivery details with inline validation and error feedback
- Use the storefront comfortably on mobile, including 375px-wide screens

### Kitchen admin features

- Sign in through a signed, HttpOnly, expiring session cookie
- View orders and kitchen menu stock
- Update item availability
- Advance or cancel orders with server-enforced status transitions

## Tech stack

- **Frontend:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS plus application CSS
- **Backend:** Express, TypeScript
- **Validation:** Zod shared by the checkout client and API
- **Database:** MySQL 8.0+, Prisma
- **Testing:** Node.js native test runner

## Architecture highlights

- The admin key is exchanged for a signed, expiring `HttpOnly` session cookie. Protected routes rely on that server-managed session rather than browser session storage.
- Checkout uses shared Zod validation on the client and server.
- Order totals are calculated from current database prices inside a Prisma transaction.
- Product/quantity lines are normalized and duplicate lines are combined.
- In production, Express serves `dist/` for the React application and keeps `/api` routes on the same origin.

## Local setup

### Prerequisites

- Node.js 20.19+, 22.12+, or 24+
- MySQL 8.0+

### 1. Configure the environment

Copy `.env.example` to `.env`, then set:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL connection URL, for example `mysql://USER:PASSWORD@localhost:3306/dew_licious` |
| `ADMIN_API_KEY` | Unique random admin secret of at least 32 characters |
| `PORT` | API and production web server port; defaults to `3001` |
| `VITE_API_URL` | Browser API base URL; keep `/api` for same-origin deployments |
| `CORS_ORIGINS` | Optional comma-separated exact production origins |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops; defaults to `0` |

Create a local database and application user with MySQL 8.0, then update `DATABASE_URL`. Keep `.env` private.

### 2. Install and initialize

```sh
npm ci
npm run db:generate
npm run db:push
npm run db:seed
```

### 3. Run locally

```sh
npm run dev
```

- Storefront: `http://localhost:5173`
- Kitchen dashboard: `http://localhost:5173/admin`
- API liveness: `http://localhost:3001/api/health/live` or `http://localhost:3001/api/health`
- API/database readiness: `http://localhost:3001/api/health/ready` or `http://localhost:3001/api/ready`

Vite proxies `/api` requests to the Express development server.

## Testing and build

```sh
npm run typecheck
npm test
npm run build
```

The build regenerates Prisma Client, type-checks the source, builds the React client, and compiles the server.

## Production deployment

1. Provision a managed MySQL 8.0+ database.
2. Set production environment variables through the hosting platform's secret configuration.
3. Install dependencies and build:

   ```sh
   npm ci --include=dev && npm run build && npm run db:migrate:deploy && npm run db:seed
   ```

   This combined Build Command keeps required build tooling installed when `NODE_ENV=production`.
4. Start the application with `npm start`. `start.ts` selects production mode.
5. Configure liveness at `/api/health` and database readiness at `/api/ready`. Readiness returns `503` when MySQL is unavailable.
6. Set `TRUST_PROXY_HOPS=1` on single reverse-proxy hosts such as Render. Set it to the exact number of trusted proxy hops on other platforms. In production the admin cookie is `Secure`; it is plain HTTP only in local development.
7. Set `CORS_ORIGINS` to exact HTTPS origins only when the client or API is accessed cross-origin. Same-origin deployments should normally leave it empty.

Reverse-proxy TLS termination and platform networking must be configured so Express receives the trusted forwarded protocol correctly. The app's proxy trust setting defaults to zero and should not be made broader than necessary.

## Screenshots

Add storefront, bag, checkout, and kitchen dashboard screenshots under `docs/screenshots/`.

- `docs/screenshots/storefront-desktop.png`
- `docs/screenshots/storefront-mobile.png`
- `docs/screenshots/bag-mobile.png`
- `docs/screenshots/checkout-mobile.png`
- `docs/screenshots/admin-dashboard.png`

## Project layout

```text
prisma/       Database models, migrations, and seed data
server/       Express app, configuration, Prisma, and order services
shared/       Validation shared across client and server
src/          React storefront and kitchen dashboard
docs/         Deployment and project documentation
```

## Current operational notes

- Rate limiting is process-local. A shared store should be used before running multiple application instances.
- The admin key gate is appropriate for a small team. Larger deployments should use individual staff accounts and roles.
- No payment provider is configured. Payment and fulfillment policies should be integrated and verified before accepting online payment.
- Replace example contact details, menu imagery, currency/locale assumptions, and neighborhood copy before public launch.
