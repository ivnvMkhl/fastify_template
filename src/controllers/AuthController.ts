import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from '@services/AuthService';

export class AuthController {
    constructor(private authService: AuthService) {}

    async logout(request: FastifyRequest, reply: FastifyReply) {
        try {
            const refreshToken = request.cookies.refresh_token;

            if (refreshToken) {
                await this.authService.logout(refreshToken);
            }

            // Очищаем cookies
            reply.clearCookie('access_token');
            reply.clearCookie('refresh_token');
            reply.clearCookie('user');

            return reply.send({ message: 'Logged out successfully' });
        } catch (error) {
            console.error('Logout error:', error);
            // В любом случае очищаем cookies
            reply.clearCookie('access_token');
            reply.clearCookie('refresh_token');
            reply.clearCookie('user');
            return reply.send({ message: 'Logged out successfully' });
        }
    }

    async getProfile(request: FastifyRequest, reply: FastifyReply) {
        try {
            const accessToken = request.headers.authorization;
            if (!accessToken) {
                return reply.status(401).send({ error: 'Not authenticated' });
            }

            // Проверяем токен через Keycloak
            const userInfo = await this.authService.getUserInfo(accessToken);
            return reply.send({
                user: userInfo,
                authenticated: true,
            });
        } catch (error) {
            console.error('Get profile error:', error);
            return reply.status(401).send({ error: 'Invalid or expired token' });
        }
    }

    async register(
        request: FastifyRequest<{
            Body: {
                email: string;
                username: string;
                password: string;
                firstName?: string;
                lastName?: string;
            };
        }>,
        reply: FastifyReply,
    ) {
        try {
            const { email, username, password, firstName, lastName } = request.body;

            if (!email || !username || !password) {
                return reply.status(400).send({ error: 'Email, username and password are required' });
            }

            if (password.length < 8) {
                return reply.status(400).send({ error: 'Password must be at least 8 characters' });
            }

            const userId = await this.authService.registerUser(email, username, password, firstName, lastName);

            return reply.status(201).send({
                success: true,
                message: 'User registered successfully. Please verify your email.',
                userId,
            });
        } catch (error) {
            console.error('Register error:', error);
            return reply.status(400).send({ error: error instanceof Error ? error.message : 'Registration failed' });
        }
    }

    async loginPassword(
        request: FastifyRequest<{
            Body: {
                username: string;
                password: string;
            };
        }>,
        reply: FastifyReply,
    ) {
        try {
            const { username, password } = request.body;

            if (!username || !password) {
                return reply.status(400).send({ error: 'Username and password are required' });
            }

            const tokenData = await this.authService.loginWithPassword(username, password);
            console.log('tokenData ', tokenData);
            const userInfo = await this.authService.getUserInfo(tokenData.access_token);

            // Сохраняем в cookies
            reply.setCookie('access_token', tokenData.access_token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: tokenData.expires_in,
            });

            reply.setCookie('refresh_token', tokenData.refresh_token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: tokenData.expires_in * 24, // 24 hours
            });

            reply.setCookie('user', JSON.stringify(userInfo), {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: tokenData.expires_in,
            });

            return reply.send({
                success: true,
                user: userInfo,
                authenticated: true,
            });
        } catch (error) {
            console.error('Login error:', error);
            return reply.status(401).send({ error: error instanceof Error ? error.message : 'Authentication failed' });
        }
    }

    async verifyEmail(
        request: FastifyRequest<{
            Body: {
                token: string;
            };
        }>,
        reply: FastifyReply,
    ) {
        try {
            // Keycloak обрабатывает верификацию email автоматически через токен в письме
            // Этот endpoint может быть использован для проверки статуса верификации
            const { token } = request.body;

            // Token верификации обрабатывается на стороне Keycloak
            // Пользователь переходит по ссылке из письма, и Keycloak обновляет статус
            return reply.send({
                success: true,
                message: 'Please check your email and click the verification link',
            });
        } catch (error) {
            console.error('Verify email error:', error);
            return reply.status(400).send({ error: 'Failed to verify email' });
        }
    }

    async forgotPassword(
        request: FastifyRequest<{
            Body: {
                email: string;
            };
        }>,
        reply: FastifyReply,
    ) {
        try {
            const { email } = request.body;

            // Отправить письмо для сброса пароля через Keycloak
            await this.authService.sendResetPasswordEmail(email);

            return reply.send({
                success: true,
                message: 'Password reset link has been sent to your email',
            });
        } catch (error) {
            console.error('Forgot password error:', error);
            // Возвращаем успех для безопасности (чтобы не раскрыть существование email)
            // Если пользователя нет, Keycloak тоже не вызовет ошибку
            return reply.send({
                success: true,
                message: 'Password reset link has been sent to your email',
            });
        }
    }

    async resetPassword(
        request: FastifyRequest<{
            Body: {
                token: string;
                password: string;
            };
        }>,
        reply: FastifyReply,
    ) {
        try {
            // Keycloak обрабатывает сброс пароля автоматически через токен в письме
            // Когда пользователь переходит по ссылке из письма, Keycloak показывает форму для ввода нового пароля
            return reply.send({
                success: true,
                message: 'Please follow the instructions in the email to reset your password',
            });
        } catch (error) {
            console.error('Reset password error:', error);
            return reply.status(400).send({ error: 'Failed to reset password' });
        }
    }
}
