import type { Container } from '@utils/container';
import type { FastifyInstance } from 'fastify';
import { requireAuth } from '@middleware/auth';

export async function authRoutes({ fastify, container }: { fastify: FastifyInstance; container: Container }) {
    const authController = container.cradle.authController;

    // Получить профиль текущего пользователя (защищенный маршрут)
    fastify.get(
        '/auth/me',
        {
            preHandler: requireAuth,
            schema: {
                tags: ['auth'],
                summary: 'Получить профиль текущего пользователя',
                description: 'Возвращает информацию о текущем аутентифицированном пользователе',
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            user: {
                                type: 'object',
                                properties: {
                                    sub: { type: 'string' },
                                    email_verified: { type: 'boolean' },
                                    email: { type: 'string' },
                                    name: { type: 'string' },
                                },
                                required: ['sub', 'email_verified', 'email', 'name'],
                            },
                            authenticated: { type: 'boolean' },
                        },
                        required: ['user', 'authenticated'],
                    },
                    401: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.getProfile(request, reply),
    );

    // Выход из системы
    fastify.post(
        '/auth/logout',
        {
            preHandler: requireAuth,
            schema: {
                tags: ['auth'],
                summary: 'Выход из системы',
                description: 'Очищает токены и выходит из системы',
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            message: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.logout(request, reply),
    );

    // Регистрация нового пользователя
    fastify.post(
        '/auth/register',
        {
            schema: {
                tags: ['auth'],
                summary: 'Регистрация нового пользователя',
                description: 'Создает нового пользователя с указанными данными',
                body: {
                    type: 'object',
                    required: ['email', 'username', 'password'],
                    properties: {
                        email: { type: 'string', format: 'email' },
                        username: { type: 'string' },
                        password: { type: 'string', minLength: 8 },
                        firstName: { type: 'string' },
                        lastName: { type: 'string' },
                    },
                },
                response: {
                    201: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                            userId: { type: 'string' },
                        },
                    },
                    400: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.register(request as any, reply),
    );

    // Логин через username/password (кастомная форма)
    fastify.post(
        '/auth/login-password',
        {
            schema: {
                tags: ['auth'],
                summary: 'Вход через username/password',
                description: 'Аутентификация через кастомную форму',
                body: {
                    type: 'object',
                    required: ['username', 'password'],
                    properties: {
                        username: { type: 'string' },
                        password: { type: 'string' },
                    },
                },
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            user: { type: 'object' },
                            authenticated: { type: 'boolean' },
                        },
                    },
                    401: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.loginPassword(request as any, reply),
    );

    // Подтверждение email
    fastify.post(
        '/auth/verify-email',
        {
            schema: {
                tags: ['auth'],
                summary: 'Подтверждение email',
                description: 'Подтверждает email пользователя по токену',
                body: {
                    type: 'object',
                    required: ['token'],
                    properties: {
                        token: { type: 'string' },
                    },
                },
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                        },
                    },
                    400: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.verifyEmail(request as any, reply),
    );

    // Запрос на восстановление пароля
    fastify.post(
        '/auth/forgot-password',
        {
            schema: {
                tags: ['auth'],
                summary: 'Запрос на восстановление пароля',
                description: 'Отправляет ссылку для восстановления пароля на email',
                body: {
                    type: 'object',
                    required: ['email'],
                    properties: {
                        email: { type: 'string', format: 'email' },
                    },
                },
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                        },
                    },
                    400: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.forgotPassword(request as any, reply),
    );

    // Сброс пароля
    fastify.post(
        '/auth/reset-password',
        {
            schema: {
                tags: ['auth'],
                summary: 'Сброс пароля',
                description: 'Сбрасывает пароль по токену',
                body: {
                    type: 'object',
                    required: ['token', 'password'],
                    properties: {
                        token: { type: 'string' },
                        password: { type: 'string', minLength: 8 },
                    },
                },
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            message: { type: 'string' },
                        },
                    },
                    400: {
                        type: 'object',
                        properties: {
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
        async (request, reply) => await authController.resetPassword(request as any, reply),
    );
}
