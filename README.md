# DEW-LICIOUS Cafe & Kitchen

A responsive cafe ordering portfolio project with a customer storefront, persistent bag,
checkout, and a protected kitchen/admin dashboard.

**Live demo:** https://dew-licious-kitchen.vercel.app/

## Features

- Browse menu categories and available products
- Add, edit, and remove items in a persistent shopping bag
- Place orders through validated checkout
- Sign in to a protected admin dashboard
- View orders and update order status
- Manage products, categories, availability, and product images
- Responsive storefront and dashboard layouts

## Tech stack

- React 18, TypeScript, Vite
- Tailwind CSS
- Supabase Auth, PostgreSQL, Edge Functions, Storage, and Row Level Security
- Zod validation
- Node.js native test runner

## Architecture

The deployed application uses the Supabase-backed frontend in `src/services/api.ts`.
The Edge Function in `supabase/functions/create-order/` handles order creation, while
Supabase PostgreSQL and RLS enforce data access. The repository also contains an
Express/Prisma/MySQL implementation in `server/` and `prisma/`; this is a separate
backend implementation and is not the active path used by the deployed frontend.

## Local setup

Requirements: Node.js 20+.

```sh
npm ci
cp .env.example .env
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env`.
The Supabase project must include the schema, migrations, Edge Function, storage bucket,
authentication users, and RLS policies described by the `supabase/` directory.

## Validation

```sh
npm test
npm run build
```

Current verification: 12 tests pass and the production build completes.

## Resume summary

**DEW-LICIOUS Cafe & Kitchen** | React, TypeScript, Supabase
- Built a responsive cafe ordering platform with a persistent bag and validated checkout.
- Developed a protected kitchen dashboard for order management and menu administration.
- Implemented Supabase authentication, PostgreSQL/RLS-backed data access, Edge Functions,
  and product image storage.
- Added automated tests and verified the production build.

**Live demo:** https://dew-licious-kitchen.vercel.app/

## Portfolio notes

This is a portfolio/demo project. The seeded menu is working sample data and should not
be presented as a live commercial payment or fulfillment system. Payment integration is
not configured. Replace demo menu content and confirm business details before production use.
