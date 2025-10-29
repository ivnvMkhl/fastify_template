#!/bin/bash

# Скрипт для создания базы данных и пользователя Keycloak с настройками из переменных окружения
# Этот скрипт выполняется при инициализации PostgreSQL

set -e

# Получаем настройки из переменных окружения с fallback значениями
KEYCLOAK_DB_NAME=${KEYCLOAK_DB_NAME:-keycloak}
KEYCLOAK_DB_USER=${KEYCLOAK_DB_USER:-keycloak_user}
KEYCLOAK_DB_PASSWORD=${KEYCLOAK_DB_PASSWORD:-keycloak_password_123}

echo "Создание базы данных и пользователя Keycloak:"
echo "  База данных: $KEYCLOAK_DB_NAME"
echo "  Пользователь: $KEYCLOAK_DB_USER"

# Создаем временный SQL файл с подстановкой переменных
cat > /tmp/init-keycloak-user.sql << EOF
-- Создание базы данных для Keycloak
CREATE DATABASE $KEYCLOAK_DB_NAME;

-- Создание пользователя для Keycloak
DO \$\$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$KEYCLOAK_DB_USER') THEN
        CREATE USER $KEYCLOAK_DB_USER WITH PASSWORD '$KEYCLOAK_DB_PASSWORD';
        RAISE NOTICE 'Пользователь $KEYCLOAK_DB_USER создан';
    ELSE
        ALTER USER $KEYCLOAK_DB_USER WITH PASSWORD '$KEYCLOAK_DB_PASSWORD';
        RAISE NOTICE 'Пароль пользователя $KEYCLOAK_DB_USER обновлен';
    END IF;
END
\$\$;

-- Предоставление прав доступа только к базе $KEYCLOAK_DB_NAME
GRANT ALL PRIVILEGES ON DATABASE $KEYCLOAK_DB_NAME TO $KEYCLOAK_DB_USER;
GRANT CONNECT ON DATABASE $KEYCLOAK_DB_NAME TO $KEYCLOAK_DB_USER;

-- Настройка прав в базе $KEYCLOAK_DB_NAME
\c $KEYCLOAK_DB_NAME;
GRANT ALL ON SCHEMA public TO $KEYCLOAK_DB_USER;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO $KEYCLOAK_DB_USER;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO $KEYCLOAK_DB_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO $KEYCLOAK_DB_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO $KEYCLOAK_DB_USER;


-- Возврат к основной базе данных
\c $POSTGRES_DB;

-- Вывод информации о созданной базе данных и пользователе
SELECT 'База данных и пользователь Keycloak успешно созданы:' as message;
SELECT datname as "База данных" FROM pg_database WHERE datname = '$KEYCLOAK_DB_NAME';
SELECT rolname as "Пользователь" FROM pg_roles WHERE rolname = '$KEYCLOAK_DB_USER';
EOF

# Выполняем SQL скрипт
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f /tmp/init-keycloak-user.sql

# Удаляем временный файл
rm -f /tmp/init-keycloak-user.sql

echo "База данных '$KEYCLOAK_DB_NAME' и пользователь '$KEYCLOAK_DB_USER' успешно созданы и настроены"
