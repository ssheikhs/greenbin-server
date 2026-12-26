/// <reference types="node" />
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

// On Vercel the exported app is used as the serverless handler.
// Locally (npm run dev / npm start) we start a normal HTTP server.
if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      app.listen(env.port, () => {
        console.log(`GreenBin API listening on http://localhost:${env.port}`);
      });
    })
    .catch((error) => {
      console.error('Could not start the server', error);
      process.exit(1);
    });
}

export default app;
