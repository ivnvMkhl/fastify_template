import { PrismaClient } from '@prisma/client';
import { HealthController } from '@controllers/HealthController';

declare module 'fastify' {
  interface FastifyInstance {}
}

