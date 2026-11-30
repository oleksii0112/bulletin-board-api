# Bulletin Board API

**English** | [Українська](README.uk.md)

A REST API for a bulletin board built with Express 5, Prisma 7 and PostgreSQL. Anonymous visitors can browse announcements, registered users can post their own, and only the author can edit or delete an announcement.

## Features

- Registration and login with JWT: the access token lives 15 minutes, the refresh token lives 7 days.
- Refresh token rotation: every refresh deletes the old token and issues a new pair. Refresh tokens are stored in the database.
- One active session per user: a new login revokes the previous refresh token.
- Passwords are stored only as bcrypt hashes and are never returned in responses.
- Announcement list with case-insensitive title search, sorting and pagination (10 items per page).
- Ownership check: other users' announcements cannot be updated or deleted (`403 Access denied`).
- Validation of request body, path parameters and query parameters with Zod, with detailed error messages.
- OpenAPI 3.0 documentation in Swagger UI, generated from the same Zod schemas used for validation.

## Tech stack

| Technology                         | Purpose                           |
| ---------------------------------- | --------------------------------- |
| Node.js, TypeScript, tsx           | runtime and language              |
| Express 5                          | HTTP server and routing           |
| PostgreSQL 16 (Docker)             | database                          |
| Prisma 7 + `@prisma/adapter-pg`    | ORM and migrations                |
| Zod 4                              | input validation                  |
| jsonwebtoken, bcrypt               | authentication, password hashing  |
| zod-to-openapi, swagger-ui-express | API documentation                 |

## Getting started

Requires Node.js 20.19+ (or 22.12+ / 24+) and Docker.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from the template and fill in the values:

   ```bash
   cp .env.example .env
   ```

   | Variable                                            | Description                                                                              |
   | --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
   | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | database credentials for the PostgreSQL container                                        |
   | `DATABASE_URL`                                      | connection string, e.g. `postgresql://USER:PASSWORD@localhost:5432/DB?schema=public`     |
   | `JWT_SECRET`                                        | secret used to sign tokens, a long random string                                         |
   | `PORT`                                              | server port, optional (defaults to `3000`)                                               |

   You can generate a random secret with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

4. Apply migrations and generate the Prisma Client (the `generated/` folder is not committed to git):

   ```bash
   npm run prisma:migrate
   npm run prisma:generate
   ```

5. Start the server:

   ```bash
   npm run dev
   ```

   Documentation: http://localhost:3000/api-docs

## Endpoints

### Auth

| Method | Path             | Description                                   | Token |
| ------ | ---------------- | --------------------------------------------- | ----- |
| POST   | `/auth/register` | Register, returns the user and a token pair   | —     |
| POST   | `/auth/login`    | Log in, returns the user and a new token pair | —     |
| POST   | `/auth/refresh`  | Exchange a refresh token for a new token pair | —     |
| POST   | `/auth/logout`   | Log out, deletes the refresh token            | ✓     |
| GET    | `/auth/me`       | Current user's profile                        | ✓     |

### Announcements

| Method | Path                 | Description                                  | Token |
| ------ | -------------------- | -------------------------------------------- | ----- |
| GET    | `/announcements`     | List with search, sorting and pagination     | —     |
| GET    | `/announcements/:id` | Single announcement with author data         | —     |
| POST   | `/announcements`     | Create; the author is taken from the token   | ✓     |
| PATCH  | `/announcements/:id` | Partial update, author only                  | ✓     |
| DELETE | `/announcements/:id` | Delete, author only                          | ✓     |

## Authentication

Protected endpoints expect the access token in the header:

```http
Authorization: Bearer <accessToken>
```

When the access token expires, send the refresh token to `POST /auth/refresh`:

```json
{ "refreshToken": "<refreshToken>" }
```

The response contains a new token pair, and the old refresh token stops working. `POST /auth/logout` deletes the refresh token from the database; an access token that was already issued stays valid until it expires (up to 15 minutes).

## Example response

`GET /announcements?search=bike&sort=newest&page=1`

```json
{
  "data": [
    {
      "id": 6,
      "title": "Mountain bike for sale",
      "description": "Mountain bike, 21 speeds, good condition",
      "price": 8000,
      "category": "sale",
      "createdAt": "2025-01-11T10:00:00.000Z",
      "updatedAt": "2025-01-11T10:00:00.000Z",
      "user": {
        "id": 1,
        "username": "ivan_petrenko",
        "email": "ivan@example.com",
        "name": "Ivan"
      }
    }
  ],
  "pagination": { "total": 1, "page": 1, "totalPages": 1, "perPage": 10 }
}
```

## Errors

Errors are returned as `{ "error": "..." }`. Validation errors also include `details`:

```json
{
  "error": "Validation failed",
  "details": { "title": ["Too small: expected string to have >=5 characters"] }
}
```

| Code | When                                                                          |
| ---- | ----------------------------------------------------------------------------- |
| 400  | invalid body, path parameter or query; empty PATCH body; malformed JSON       |
| 401  | missing, invalid or expired token; wrong username or password                 |
| 403  | attempt to update or delete someone else's announcement                       |
| 404  | announcement or route not found                                               |
| 409  | `username` or `email` is already taken                                        |

## Validation rules

### POST /auth/register

| Field      | Rules                                  |
| ---------- | -------------------------------------- |
| `username` | string, required, 3–30 characters      |
| `email`    | valid email, required                  |
| `password` | string, required, at least 6 characters |
| `name`     | string, required, at least 2 characters |

### POST /announcements

| Field         | Rules                                                          |
| ------------- | -------------------------------------------------------------- |
| `title`       | string, required, 5–50 characters (surrounding spaces trimmed) |
| `description` | string, required, at least 10 characters                       |
| `price`       | number, required, greater than 0                               |
| `category`    | one of: `sale`, `service`, `job`, `other`                      |

`PATCH /announcements/:id` uses the same rules, but every field is optional; at least one field must be provided.

### GET /announcements

| Parameter | Description                                          |
| --------- | ---------------------------------------------------- |
| `search`  | case-insensitive search by title                     |
| `sort`    | `newest` (default) or `oldest`                       |
| `page`    | page number, integer greater than 0 (defaults to 1)  |

## Project structure

```
bulletin_board/
├── prisma/
│   ├── migrations/        # SQL migrations
│   ├── schema.prisma      # User, RefreshToken, Announcement models
│   └── client.ts          # Prisma Client with the pg adapter
├── src/
│   ├── controllers/       # request handlers
│   ├── middleware/        # authenticate, validateBody / validateParams / validateQuery
│   ├── routes/            # auth and announcements routers
│   ├── validators/        # Zod schemas and OpenAPI registration
│   └── openapi.ts         # registry, bearerAuth, document generation
├── app.ts                 # Express app, Swagger UI, error handling
├── docker-compose.yml     # PostgreSQL 16
├── prisma.config.ts
├── .env.example
├── package.json
└── tsconfig.json
```

## Scripts

| Command                   | Description                           |
| ------------------------- | ------------------------------------- |
| `npm run dev`             | start with auto-restart (`tsx --watch`) |
| `npm start`               | start without auto-restart            |
| `npm run prisma:migrate`  | create and apply migrations           |
| `npm run prisma:generate` | generate the Prisma Client            |
| `npx tsc --noEmit`        | type check                            |

## API documentation

Swagger UI is available at http://localhost:3000/api-docs. To call protected endpoints, log in with `POST /auth/login`, click **Authorize** and paste the `accessToken` without the `Bearer` prefix.

## License

ISC