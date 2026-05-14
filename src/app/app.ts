import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';

import routes from './routes';
import { errorHandler } from './middleware/error.middleware'; // ← global error handler
import { env } from './config/env';

const app = express();

app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(helmet());
app.use(compression());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_, res) => {
  res.json({ success: true, message: 'CRM Backend Running 🚀' });
});

app.use('/api', routes);

// ── Global error handler — MUST be the last middleware ────────
app.use(errorHandler);

export default app;