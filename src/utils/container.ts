import { createContainer, asClass, asValue, Lifetime, InjectionMode } from 'awilix';
import { PrismaClient } from '@prisma/client';
import { HealthController, AuthController } from '@controllers/index';
import { AuthService } from '@services/AuthService';
import Fastify, { FastifyInstance } from 'fastify';

export const container = createContainer<{
    prisma: PrismaClient;
    healthController: HealthController;
    authController: AuthController;
    authService: AuthService;
    fastify: FastifyInstance;
}>({
    injectionMode: InjectionMode.CLASSIC,
});

const prismaClient = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

const fastify = Fastify({
    logger: {
        level: process.env.LOG_LEVEL || 'info',
    },
});

// Инициализация AuthService
const authService = new AuthService({
    url: process.env.KEYCLOAK_INNER_URL || 'http://keycloak:8080',
    realm: process.env.KEYCLOAK_REALM || 'myapp',
    clientId: process.env.KEYCLOAK_CLIENT_ID || 'fastify-app',
    clientSecret: process.env.KEYCLOAK_CLIENT_SECRET || '',
});

container.register({
    prisma: asValue(prismaClient),
    fastify: asValue(fastify),
    authService: asValue(authService),
    healthController: asClass(HealthController, {
        lifetime: Lifetime.TRANSIENT,
    }),
    authController: asClass(AuthController, {
        lifetime: Lifetime.TRANSIENT,
    }),
});

export type Container = typeof container;
