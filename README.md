# Fastify + Prisma + PostgreSQL + Keycloak Template

A minimalist starter template for building APIs with Fastify, Prisma, PostgreSQL, and Keycloak authentication.

## Stack

- Fastify (TypeScript)
- Prisma ORM
- PostgreSQL
- Keycloak (OIDC)

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Copy envs and adjust values:

```bash
cp env.example .env
```

3. Prepare database and Prisma client:

```bash
npm run db:generate && npm run db:push
```

4. Run in development:

```bash
npm run dev
```

Swagger docs (if enabled): `http://localhost:3000/docs`

## Notes

- Requires a running PostgreSQL instance and a Keycloak realm/client configuration.
- See `env.example` for required environment variables.
