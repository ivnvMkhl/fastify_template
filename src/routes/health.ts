import type { Container } from '@utils/container';
import type { FastifyInstance } from 'fastify';
import { requireAuth } from '@middleware/auth';

export async function healthRoutes({ fastify, container }: { fastify: FastifyInstance; container: Container }) {
    fastify.get(
        '/',
        {
            preHandler: requireAuth,
            schema: {
                tags: ['health'],
                summary: 'Информация об API',
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            message: { type: 'string' },
                            version: { type: 'string' },
                            architecture: { type: 'string' },
                            docs: { type: 'string' },
                            health: { type: 'string' },
                        },
                    },
                },
            },
        },
        (request, reply) => container.cradle.healthController.getApiInfo(request, reply),
    );

    fastify.get(
        '/health',
        {
            preHandler: requireAuth,
            schema: {
                tags: ['health'],
                summary: 'Проверка состояния сервера',
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            status: { type: 'string', enum: ['ok'] },
                            timestamp: { type: 'string' },
                            uptime: { type: 'number' },
                        },
                    },
                },
            },
        },
        (request, reply) => container.cradle.healthController.getHealth(request, reply),
    );

    fastify.get(
        '/health/db',
        {
            preHandler: requireAuth,
            schema: {
                tags: ['health'],
                summary: 'Проверка подключения к базе данных',
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            status: { type: 'string', enum: ['success'] },
                            message: { type: 'string' },
                            timestamp: { type: 'string' },
                        },
                    },
                    500: {
                        type: 'object',
                        properties: {
                            status: { type: 'string', enum: ['error'] },
                            message: { type: 'string' },
                            timestamp: { type: 'string' },
                        },
                    },
                },
            },
        },
        (request, reply) => container.cradle.healthController.getDatabaseHealth(request, reply),
    );
}
