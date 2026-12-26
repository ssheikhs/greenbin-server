# GreenBin Server

The REST API for GreenBin. It handles users, pickup requests, categories, areas, recycling centers, payments, uploads and the AI assistant.

**Live API:** [greenbin-server.vercel.app](https://greenbin-server.vercel.app)
**Client:** [greenbin-client.vercel.app](https://greenbin-client.vercel.app)
**Client repo:** [greenbin-client](https://github.com/ssheikhs/greenbin-client)

## Features

- Pickup request workflow: Requested, Approved, Scheduled, Collected, Awaiting Payment, Paid, Completed
- Final fee is calculated on the server from the actual weight and the saved unit price
- Stripe Checkout payments with verification
- Image upload to Cloudinary (JPG, PNG or WEBP, up to 2 MB)
- AI assistant powered by Groq (Gemini is also supported)
- Role-based access for customer, operator and admin
- Stats endpoints for the dashboards

## Tech Stack

- Node.js 20+ and Express 5
- TypeScript
- MongoDB with Mongoose
- Zod for validation
- Stripe, Cloudinary and Groq

## Getting Started

1. Install the packages:

   ```bash
   npm install
   ```

2. Create a `.env` file and fill in the values shown in `.env.example`. The main ones are `MONGODB_URI`, `DB_NAME`, `CLIENT_URL`, `STRIPE_SECRET_KEY`, `CLOUDINARY_*`, `AI_PROVIDER` and `GROQ_API_KEY`.

3. Add the starter data (categories, areas, recycling centers and accounts):

   ```bash
   npm run seed
   ```

4. Optional: add sample pickup requests for testing:

   ```bash
   npm run seed:demo
   ```

5. Start the server:

   ```bash
   npm run dev
   ```

## Useful Scripts

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Starts the server in development mode |
| `npm run build`     | Builds the project                    |
| `npm run seed`      | Adds starter data                     |
| `npm run seed:demo` | Adds sample pickup requests           |

## Demo Accounts

| Role     | Email                 | Password     |
| -------- | --------------------- | ------------ |
| Admin    | admin@greenbin.com    | Admin@123    |
| Operator | operator@greenbin.com | Operator@123 |
| Customer | customer@greenbin.com | Customer@123 |
