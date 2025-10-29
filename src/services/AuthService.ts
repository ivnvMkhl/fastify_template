interface KeycloakConfig {
    url: string;
    realm: string;
    clientId: string;
    clientSecret: string;
}

interface TokenResponse {
    access_token: string;
    refresh_token: string;
    id_token: string;
    expires_in: number;
    token_type: string;
}

interface UserInfo {
    sub: string;
    email?: string;
    email_verified?: boolean;
    preferred_username?: string;
    name?: string;
    given_name?: string;
    family_name?: string;
}

export class AuthService {
    private config: KeycloakConfig;

    constructor(config: KeycloakConfig) {
        this.config = config;
    }

    getLoginUrl(redirectUri: string, state?: string): string {
        const authUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/auth`;
        const params = new URLSearchParams({
            client_id: this.config.clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: 'openid profile email',
            ...(state && { state }),
        });
        return `${authUrl}?${params}`;
    }

    async exchangeCodeForToken(code: string, redirectUri: string): Promise<TokenResponse> {
        const tokenUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/token`;
        const tokenParams = new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            code,
            redirect_uri: redirectUri,
        });

        const response = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: tokenParams,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to exchange code for token: ${error}`);
        }

        return (await response.json()) as TokenResponse;
    }

    async getUserInfo(accessToken: string): Promise<UserInfo> {
        const userInfoUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/userinfo`;
        const response = await fetch(userInfoUrl, {
            headers: {
                Authorization: accessToken,
            },
        });
        if (!response.ok) {
            const error = await response.text().catch(() => 'Unknown error');
            const statusText = response.statusText || 'Unknown status';
            throw new Error(`Failed to get user info (${response.status}): ${statusText} - ${error}`);
        }

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            throw new Error(`Unexpected content type: ${contentType}, response: ${text}`);
        }

        return (await response.json()) as UserInfo;
    }

    async refreshToken(refreshToken: string): Promise<TokenResponse> {
        const tokenUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/token`;
        const tokenParams = new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            refresh_token: refreshToken,
        });

        const response = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: tokenParams,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to refresh token: ${error}`);
        }

        return (await response.json()) as TokenResponse;
    }

    async logout(refreshToken: string): Promise<void> {
        const logoutUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/logout`;
        const params = new URLSearchParams({
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            refresh_token: refreshToken,
        });

        const response = await fetch(logoutUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to logout: ${error}`);
        }
    }

    // Получить admin token для управления пользователями
    async getAdminToken(): Promise<string> {
        const tokenUrl = `${this.config.url}/realms/master/protocol/openid-connect/token`;
        const params = new URLSearchParams({
            grant_type: 'password',
            client_id: 'admin-cli',
            username: process.env.KEYCLOAK_ADMIN || 'admin',
            password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin123',
        });

        const response = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get admin token: ${error}`);
        }

        const data = (await response.json()) as { access_token: string };
        return data.access_token;
    }

    // Регистрация пользователя через Admin API
    async registerUser(
        email: string,
        username: string,
        password: string,
        firstName?: string,
        lastName?: string,
    ): Promise<string> {
        const adminToken = await this.getAdminToken();

        // Создать пользователя
        const userData = {
            username,
            email,
            enabled: true,
            emailVerified: false,
            firstName: firstName || '',
            lastName: lastName || '',
            credentials: [
                {
                    type: 'password',
                    value: password,
                    temporary: false,
                },
            ],
        };

        const createResponse = await fetch(`${this.config.url}/admin/realms/${this.config.realm}/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify(userData),
        });

        if (!createResponse.ok) {
            const error = await createResponse.text();
            throw new Error(`Failed to register user: ${error}`);
        }

        // Получить ID созданного пользователя из заголовка Location
        const location = createResponse.headers.get('location');
        let userId: string | undefined;

        if (location) {
            // Извлечь userId из URL: .../users/{userId}
            userId = location.split('/').pop()?.split('?')[0];
        }

        if (!userId) {
            // Fallback: найти пользователя по username
            const usersResponse = await fetch(
                `${this.config.url}/admin/realms/${this.config.realm}/users?username=${encodeURIComponent(username)}&exact=true`,
                {
                    headers: {
                        Authorization: `Bearer ${adminToken}`,
                    },
                },
            );

            const users = (await usersResponse.json()) as Array<{ id: string }>;
            userId = users[0]?.id;
        }

        if (!userId) {
            throw new Error('Failed to get user ID after registration');
        }

        // Очистить Required Actions чтобы пользователь мог сразу залогиниться
        try {
            await this.clearRequiredActions(userId);
        } catch (error) {
            console.warn('Failed to clear required actions:', error);
            // Продолжаем, даже если не удалось очистить
        }

        return userId;
    }

    // Логин через username/password (Resource Owner Password Credentials)
    async loginWithPassword(username: string, password: string): Promise<TokenResponse> {
        const tokenUrl = `${this.config.url}/realms/${this.config.realm}/protocol/openid-connect/token`;
        const params = new URLSearchParams({
            grant_type: 'password',
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            username,
            password,
            scope: 'openid profile email',
        });

        const response = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to login with password: ${error}`);
        }

        return (await response.json()) as TokenResponse;
    }

    // Найти пользователя по email
    async findUserByEmail(email: string): Promise<{ id: string } | null> {
        const adminToken = await this.getAdminToken();

        const response = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users?email=${encodeURIComponent(email)}`,
            {
                headers: {
                    Authorization: `Bearer ${adminToken}`,
                },
            },
        );

        if (!response.ok) {
            throw new Error('Failed to find user by email');
        }

        const users = (await response.json()) as Array<{ id: string }>;
        return users.length > 0 ? users[0] : null;
    }

    // Обновить статус emailVerified пользователя
    async updateEmailVerified(userId: string, emailVerified: boolean): Promise<void> {
        const adminToken = await this.getAdminToken();

        const response = await fetch(`${this.config.url}/admin/realms/${this.config.realm}/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
                emailVerified,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to update email verified status: ${error}`);
        }
    }

    // Сбросить пароль пользователя
    async resetUserPassword(userId: string, newPassword: string): Promise<void> {
        const adminToken = await this.getAdminToken();

        const response = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users/${userId}/reset-password`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminToken}`,
                },
                body: JSON.stringify({
                    type: 'password',
                    value: newPassword,
                    temporary: false,
                }),
            },
        );

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to reset password: ${error}`);
        }
    }

    // Отправить письмо для верификации email через Keycloak
    async sendVerificationEmail(email: string): Promise<void> {
        const adminToken = await this.getAdminToken();

        // Найти пользователя по email
        const usersResponse = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users?email=${encodeURIComponent(email)}`,
            {
                headers: {
                    Authorization: `Bearer ${adminToken}`,
                },
            },
        );

        if (!usersResponse.ok) {
            throw new Error('Failed to find user');
        }

        const users = (await usersResponse.json()) as Array<{ id: string }>;
        if (users.length === 0) {
            throw new Error('User not found');
        }

        const userId = users[0].id;

        // Отправить письмо для верификации
        const response = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users/${userId}/execute-actions-email`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminToken}`,
                },
                body: JSON.stringify(['VERIFY_EMAIL']),
            },
        );

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to send verification email: ${error}`);
        }
    }

    // Отправить письмо для сброса пароля через Keycloak
    async sendResetPasswordEmail(email: string): Promise<void> {
        const adminToken = await this.getAdminToken();

        // Найти пользователя по email
        const usersResponse = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users?email=${encodeURIComponent(email)}`,
            {
                headers: {
                    Authorization: `Bearer ${adminToken}`,
                },
            },
        );

        if (!usersResponse.ok) {
            throw new Error('Failed to find user');
        }

        const users = (await usersResponse.json()) as Array<{ id: string }>;
        if (users.length === 0) {
            throw new Error('User not found');
        }

        const userId = users[0].id;

        // Отправить письмо для сброса пароля
        const response = await fetch(
            `${this.config.url}/admin/realms/${this.config.realm}/users/${userId}/execute-actions-email`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminToken}`,
                },
                body: JSON.stringify(['UPDATE_PASSWORD']),
            },
        );

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to send reset password email: ${error}`);
        }
    }

    // Очистить Required Actions для пользователя
    async clearRequiredActions(userId: string): Promise<void> {
        const adminToken = await this.getAdminToken();

        const response = await fetch(`${this.config.url}/admin/realms/${this.config.realm}/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
                requiredActions: [],
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            console.warn(`Failed to clear required actions: ${error}`);
            // Не бросаем ошибку, чтобы не блокировать регистрацию
        }
    }
}
