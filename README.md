# GreenBin API — Smart Waste Collection & Recycling (Server)

REST API for GreenBin, built with Express 5, TypeScript and MongoDB using a modular route → controller → service → model pattern.

**Live API:** _add your Vercel URL_ · **Client:** [greenbin-client](https://github.com/ssheikhs/greenbin-client)

## Features
- Better Auth JWT verification with JWKS (`jose`) + role-based middleware (Admin, Operator, Customer) and resource ownership checks
- Collection request workflow: REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED (+ REJECTED, CANCELLED)
- Server-side final fee calculation from actual weight × saved unit price
- Stripe Checkout with server verification, webhook, duplicate-payment protection and retry
- Recycling records with weight validation and recycling centers
- MongoDB aggregation for dashboards: category totals, recycled vs non-recycled, monthly waste and revenue, area-wise stats, recycling center performance, status distribution
- AI assistant (streaming, Groq or Gemini via `AI_PROVIDER`) with live business data in the system instruction, and smart category suggestions
- Cloudinary image uploads (jpg/png/webp, max 2 MB), in-app notifications, search/filter/sort/pagination, zod validation

## Getting started
```bash
npm install
cp .env.example .env        # fill in the values
npm run seed:demo      # admin, demo users, categories, areas, centers, sample requests
npm run dev                 # http://localhost:5000
```

### Stripe webhook (optional locally)
```bash
stripe listen --forward-to localhost:5000/api/v1/payments/webhook
```
Payments are also verified when the customer returns to the success page, so the webhook is a backup.

## Folder structure
```
src/
  config/        env + MongoDB connection
  lib/           errors, pagination, stripe, groq, gemini, cloudinary helpers
  middleware/    auth (JWT + roles), validate (zod), upload, rate limit, errors
  modules/       user, operator, category, area, recycling-center, request,
                 payment, notification, stats, ai, upload
  routes/        module router
  app.ts         express app
  index.ts       entry (local server + Vercel export)
scripts/         seed.ts, create-admin.ts
```

See the full endpoint list in [`greenbin-client/docs/06-api-design.md`](https://github.com/ssheikhs/greenbin-client/blob/main/docs/06-api-design.md).
