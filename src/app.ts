import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { paymentWebhook } from './modules/payment/payment.routes.js';
import router from './routes/index.js';

const app: Express = express();

const allowedOrigins = [env.clientUrl, 'http://localhost:3000'];

app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  })
);

// make sure MongoDB is connected before any route runs (serverless cold starts)
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  await connectDB();
  next();
});

// Stripe needs the raw body to check the signature, so this comes before express.json()
app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json' }), paymentWebhook);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({ success: true, message: 'GreenBin API is running', version: 'v1' });
});

app.get('/api/v1/health', (_req, res) => {
  res.json({ success: true, message: 'OK', time: new Date().toISOString() });
});

app.use('/api/v1', router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
