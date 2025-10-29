import { authRoutes } from '@routes/auth';
import { registerRoutes } from '@routes/index';
import { container } from '@utils/container';

const fastify = container.cradle.fastify;

await fastify.register(import('@fastify/cors'), {
    origin: ['*'],
    credentials: true,
});

// Регистрация плагина для парсинга JSON
await fastify.register(import('@fastify/formbody'));

// Регистрация плагина для работы с cookies
await fastify.register(import('@fastify/cookie'), {
    secret: process.env.COOKIE_SECRET || 'your-secret-key-change-this-in-production',
});

await fastify.register(import('@fastify/swagger'), {
    openapi: {
        info: {
            title: 'Fastify TypeScript MVC API',
            description: 'API документация',
            version: '2.0.0',
        },
        components: {
            securitySchemes: {
                oAuth2: {
                    type: 'oauth2',
                    flows: {
                        authorizationCode: {
                            authorizationUrl: `${process.env.KEYCLOAK_UI_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/auth`,
                            tokenUrl: `${process.env.KEYCLOAK_UI_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/token`,
                            scopes: {
                                openid: 'OpenID Connect',
                                profile: 'Profile information',
                                email: 'Email access',
                            },
                        },
                    },
                },
            },
        },
        security: [
            {
                oAuth2: ['openid', 'profile', 'email'],
            },
        ],
    },
});

await fastify.register(import('@fastify/swagger-ui'), {
    routePrefix: '/docs',
    initOAuth: {
        clientId: process.env.KEYCLOAK_CLIENT_ID || '',
        clientSecret: process.env.KEYCLOAK_CLIENT_SECRET || '',
        realm: process.env.KEYCLOAK_REALM || '',
        appName: 'Your App',
        scopes: ['openid', 'profile', 'email'],
    },
    uiConfig: {
        docExpansion: 'list' as const,
        persistAuthorization: true,
    },
});

await registerRoutes({ fastify, container });

const start = async () => {
    try {
        const PORT = process.env.PORT || 3000;
        const HOST = process.env.HOST || '0.0.0.0';

        await fastify.listen({ port: Number(PORT), host: HOST });

        console.log(`🚀 Сервер запущен на http://${HOST}:${PORT}`);
        console.log(`📚 Swagger документация: http://${HOST}:${PORT}/docs`);
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};

start().catch((error) => {
    console.error('Ошибка при запуске сервера:', error);
    process.exit(1);
});

process.on('SIGINT', async () => {
    console.log('🔄 Получен сигнал SIGINT, завершаем работу...');
    await fastify.close();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('🔄 Получен сигнал SIGTERM, завершаем работу...');
    await fastify.close();
    process.exit(0);
});
