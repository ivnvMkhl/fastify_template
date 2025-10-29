import { FastifyInstance } from 'fastify';
import { healthRoutes } from './health';
import { authRoutes } from './auth';
import { Container } from '@utils/container';

export async function registerRoutes({ fastify, container }: { fastify: FastifyInstance; container: Container }) {
    await fastify.register((fastify) => healthRoutes({ fastify, container }));
    await fastify.register((fastify) => authRoutes({ fastify, container }));
}
