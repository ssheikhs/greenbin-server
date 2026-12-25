# AGENTS.md — greenbin-server

Guide for AI coding agents. Planning docs live in the client repo (`greenbin-client/docs`).

## Stack
Node.js · Express 5 · TypeScript (NodeNext, `.js` import suffixes) · Mongoose · zod · jose · Stripe · @google/genai · Cloudinary.

## Commands
`npm run dev` · `npm run build` · `npm run typecheck` · `npm run seed / npm run seed:demo` · `npm run create-admin`

## Architecture rules
- Modular pattern: `src/modules/<name>/<name>.routes.ts → .controller.ts → .service.ts → .model.ts` (+ `.validation.ts`). Register new modules in `src/routes/index.ts`.
- Controllers stay thin (read req, call service, `sendResponse`). Business rules live in services. Throw `AppError` helpers, never `res.status()` inside services.
- Validate every body with `validate(schema)`; schemas strip unknown fields.
- Protected routes use `auth(...roles)`. The role and status always come from the database, never the token payload or request body.
- Ownership: customers only their own requests/payments, operators only assigned requests.
- Prices and fees are always read/calculated on the server. Final fee = Σ(actualWeight × saved unitPrice).
- Status changes follow the state machine in `docs/03-user-journeys.md`; request status and payment status are separate fields.
- Payments: only a Stripe-verified `paid` session can mark a request PAID; keep processing idempotent (atomic updates + unique indexes).
- Notifications are side effects and must never break the main action.
- Ask before adding dependencies. No AI co-author lines in commits.
