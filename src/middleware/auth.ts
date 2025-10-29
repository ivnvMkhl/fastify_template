import { container } from '@utils/container';
import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * Middleware для проверки аутентификации
 * Проверяет наличие headers.authorization и валидирует его через Keycloak
 */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
    const accessToken = request.headers.authorization;

    try {
        if (!accessToken) {
            throw new Error();
        }

        await container.cradle.authService.getUserInfo(accessToken);
    } catch {
        return reply.status(401).send({ error: 'Not authenticated' });
    }
}
