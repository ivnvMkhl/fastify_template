import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';

export interface HealthResponse {
    status: string;
    timestamp: string;
    uptime: number;
}

export interface DatabaseHealthResponse {
    status: string;
    message: string;
    timestamp: string;
}

export interface ApiInfoResponse {
    message: string;
    version: string;
    architecture: string;
    docs: string;
    health: string;
}

export class HealthController {
    constructor(private prisma: PrismaClient) {}

    async getHealth(request: FastifyRequest, reply: FastifyReply): Promise<HealthResponse> {
        return {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        };
    }

    async getDatabaseHealth(request: FastifyRequest, reply: FastifyReply): Promise<DatabaseHealthResponse> {
        try {
            await this.prisma.$connect();
            return {
                status: 'success',
                message: 'База данных подключена успешно!',
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            reply.code(500);
            return {
                status: 'error',
                message: 'Ошибка подключения к базе данных',
                timestamp: new Date().toISOString(),
            };
        }
    }

    async getApiInfo(request: FastifyRequest, reply: FastifyReply): Promise<ApiInfoResponse> {
        return {
            message: 'Fastify TypeScript MVC API с Prisma и PostgreSQL',
            version: '2.0.0',
            architecture: 'MVC (Model-View-Controller)',
            docs: '/docs',
            health: '/health',
        };
    }
}
