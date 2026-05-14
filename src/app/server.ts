import http from 'http';

import app from './app';

import { env } from './config/env';

import { prisma } from '../core/database/prisma/Prisma.client';

const server = http.createServer(app);

async function startServer() {
  try {
    // ── Connect Database ─────────────────────────────
    await prisma.$connect();

    console.log('✅ PostgreSQL Connected');

    // ── Start Server ─────────────────────────────────
    server.listen(env.PORT, () => {
      console.log(`🚀 Server running on port ${env.PORT}`);
    });

  } catch (error) {
    console.error('❌ Database Connection Failed');

    console.error(error);

    process.exit(1);
  }
}

startServer();