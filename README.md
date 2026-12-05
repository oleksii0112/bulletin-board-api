# Bulletin Board API

**English** | [Українська](README.uk.md)

A REST API for a bulletin board built with Express 5, Prisma 7 and PostgreSQL. Anonymous visitors can browse announcements, registered users can post their own with an optional photo, and only the author can edit or delete an announcement.

## Features

- Registration and login with JWT: the access token lives 15 minutes, the refresh token lives 7 days.
- Refresh token rotation: every refresh deletes the old token and issues a new pair. The database stores only a SHA-256 hash of each refresh token, so a database leak does not expose working tokens.
- One active session per user: a new login revokes the previous refresh token.
- Passwords are stored only as bcrypt hashes and are never returned in responses.
- Announcement photos: sent as `multipart/form-data` and stored in Cloudinary; the database keeps only the URL. When a photo is replaced or an announcement is deleted, the old photo is removed from Cloudinary.
- Announcement list with case-insensitive title search, sorting and pagination (10 items per page).
- Ownership check: other users' announcements cannot be updated or deleted (`403 Access denied`).
- Public endpoints show only the author's `id`, `username` and `name`; the email is not exposed.
- Security: helmet headers, CORS limited to the origins from `ALLOWED_ORIGINS`, rate limiting on `/auth` routes.
- Logging with pino: every HTTP request plus key events (registration, login, new announcement, photo upload).
- Validation of request body, path parameters and query parameters with Zod, with detailed error messages.
- OpenAPI 3.0 documentation in Swagger UI, generated from the same Zod schemas used for validation.
- Unit and integration tests with Vitest and Supertest on a separate test database.

## Tech stack

| Technology                         | Purpose                               |
| ---------------------------------- | ------------------------------------- |
| Node.js, TypeScript, tsx           | runtime and language                  |
| Express 5                          | HTTP server and routing               |
| PostgreSQL 16 (Docker)             | database                              |
| Prisma 7 + `@prisma/adapter-pg`    | ORM and migrations                    |
| Zod 4                              | input validation                      |
| jsonwebtoken, bcrypt               | authentication, password hashing      |
| helmet, cors, express-rate-limit   | security headers, CORS, rate limiting |
| pino, pino-http, pino-pretty       | logging                               |
| multer, Cloudinary                 | photo upload and storage              |
| zod-to-openapi, swagger-ui-express | API documentation                     |
| Vitest, Supertest                  | tests                                 |

## Getting started

Requires Node.js 20.19+ (or 22.12+ / 24+), Docker and a Cloudinary account (the free plan is enough).

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from the template and fill in the values:

   ```bash
   cp .env.example .env
   ```

   | Variable                                                               | Description                                                                                                              |
   | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
   | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`                    | database credentials for the PostgreSQL container                                                                        |
   | `DATABASE_URL`                                                         | connection string, e.g. `postgresql://USER:PASSWORD@localhost:5432/DB?schema=public`                                     |
   | `JWT_SECRET`                                                           | secret used to sign tokens, a long random string                                                                         |
   | `ALLOWED_ORIGINS`                                                      | comma-separated origins allowed by CORS, e.g. `http://localhost:5173,http://localhost:3000`                              |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials from the Cloudinary console                                                                       |
   | `TEST_DATABASE_URL`                                                    | connection string of a separate database for tests, e.g. `postgresql://USER:PASSWORD@localhost:5432/bulletin_board_test` |
   | `TEST_JWT_SECRET`                                                      | secret used to sign tokens in tests                                                                                      |
   | `PORT`                                                                 | server port, optional (defaults to `3000`)                                                                               |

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

All `/auth` routes are limited to 10 requests per 15 minutes from one IP.

| Method | Path             | Description                                   | Token |
| ------ | ---------------- | --------------------------------------------- | ----- |
| POST   | `/auth/register` | Register, returns the user and a token pair   | —     |
| POST   | `/auth/login`    | Log in, returns the user and a new token pair | —     |
| POST   | `/auth/refresh`  | Exchange a refresh token for a new token pair | —     |
| POST   | `/auth/logout`   | Log out, deletes the refresh token            | ✓     |
| GET    | `/auth/me`       | Current user's profile                        | ✓     |

### Announcements

| Method | Path                 | Description                                                         | Token |
| ------ | -------------------- | ------------------------------------------------------------------- | ----- |
| GET    | `/announcements`     | List with search, sorting and pagination                            | —     |
| GET    | `/announcements/:id` | Single announcement with the author's public data                   | —     |
| POST   | `/announcements`     | Create, optionally with a photo; the author is taken from the token | ✓     |
| PATCH  | `/announcements/:id` | Partial update or a new photo, author only                          | ✓     |
| DELETE | `/announcements/:id` | Delete together with the photo, author only                         | ✓     |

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

## Photos

`POST /announcements` and `PATCH /announcements/:id` accept `multipart/form-data` with an optional `photo` field: `.jpg`, `.png` or `.webp`, up to 5 MB. Requests without a photo can still be sent as JSON.

1. multer saves the file to `uploads/` for a moment.
2. The file is uploaded to Cloudinary, then the local copy is deleted. It is deleted even if the request fails.
3. The database stores the Cloudinary URL in `imageUrl` and the Cloudinary id in `imagePublicId` (internal field, not returned by the API).
4. When a new photo replaces the old one or the announcement is deleted, the old photo is removed from Cloudinary.

Announcements without a photo have `"imageUrl": null`.

```bash
curl -X POST http://localhost:3000/announcements \
  -H "Authorization: Bearer <accessToken>" \
  -F "title=Mountain bike for sale" \
  -F "description=Mountain bike, 21 speeds, good condition" \
  -F "price=8000" \
  -F "category=sale" \
  -F "photo=@bike.jpg"
```

curl detects the file type from the extension for `.jpg` and `.png`; for `.webp` set it explicitly: `-F "photo=@bike.webp;type=image/webp"`.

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
      "imageUrl": "https://res.cloudinary.com/demo/image/upload/v1/announcement-folder/bike.jpg",
      "user": {
        "id": 1,
        "username": "ivan_petrenko",
        "name": "Ivan"
      }
    }
  ],
  "pagination": { "total": 1, "page": 1, "totalPages": 1, "perPage": 10 }
}
```

`POST` and `PATCH` responses return the same announcement object, and the author also gets their `email`.

## Errors

Errors are returned as `{ "error": "..." }`. Validation errors also include `details`:

```json
{
  "error": "Validation failed",
  "details": { "title": ["Too small: expected string to have >=5 characters"] }
}
```

| Code | When                                                                                                |
| ---- | --------------------------------------------------------------------------------------------------- |
| 400  | invalid body, path parameter or query; PATCH without fields and photo; malformed JSON               |
| 400  | the file is not `.jpg`/`.png`/`.webp`, is larger than 5 MB or is sent in a field other than `photo` |
| 401  | missing, invalid or expired token; wrong username or password                                       |
| 403  | attempt to update or delete someone else's announcement                                             |
| 404  | announcement or route not found                                                                     |
| 409  | `username` or `email` is already taken                                                              |
| 429  | more than 10 requests to `/auth` routes in 15 minutes                                               |
| 500  | unexpected server error, for example Cloudinary is unavailable                                      |

## Validation rules

### POST /auth/register

| Field      | Rules                                   |
| ---------- | --------------------------------------- |
| `username` | string, required, 3–30 characters       |
| `email`    | valid email, required                   |
| `password` | string, required, at least 6 characters |
| `name`     | string, required, at least 2 characters |

### POST /announcements

| Field         | Rules                                                                              |
| ------------- | ---------------------------------------------------------------------------------- |
| `title`       | string, required, 5–50 characters (surrounding spaces trimmed)                     |
| `description` | string, required, at least 10 characters                                           |
| `price`       | number, required, greater than 0 (in a form it is sent as text and converted)      |
| `category`    | one of: `sale`, `service`, `job`, `other`                                          |
| `photo`       | file, optional, `.jpg`, `.png` or `.webp`, up to 5 MB (`multipart/form-data` only) |

`PATCH /announcements/:id` uses the same rules, but every field is optional; at least one field or a photo must be provided.

### GET /announcements

| Parameter | Description                                         |
| --------- | --------------------------------------------------- |
| `search`  | case-insensitive search by title                    |
| `sort`    | `newest` (default) or `oldest`                      |
| `page`    | page number, integer greater than 0 (defaults to 1) |

## Security

- **helmet** adds security headers to every response: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` and others.
- **CORS** allows browser requests only from the origins in `ALLOWED_ORIGINS`. Any other origin gets a response without `Access-Control-Allow-Origin`, and the browser blocks it. curl and Postman are not affected by CORS.
- **Rate limiting** applies only to `/auth` routes: at most 10 requests per 15 minutes from one IP, then `429` with `{ "error": "Too many requests, please try again later" }`.

## Logging

The logger is created once in `src/logger.ts` (pino with pino-pretty output) and imported where needed.

- pino-http logs every request with its method, URL, status code and response time.
- Controllers log events: user registered, logged in, logged out; announcement created; photo uploaded to or removed from Cloudinary.
- The `Authorization` header is redacted, so tokens never get into the logs.
- During tests the logger is silent.

## Tests

Tests run against a separate database, so they never touch your development data.

1. Set `TEST_DATABASE_URL` and `TEST_JWT_SECRET` in `.env`.
2. Create the test database (if it does not exist yet) and apply the migrations:

   ```bash
   npm run prisma:migrate:test
   ```

3. Run the tests:

   ```bash
   npm test
   ```

   `npm test` starts Vitest in watch mode; `npx vitest run` runs the tests once.

| File                     | What it checks                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/jwt.test.ts`      | access and refresh token payload; refresh token hashing                                                                                                                   |
| `tests/password.test.ts` | bcrypt hashing and password comparison                                                                                                                                    |
| `tests/auth.test.ts`     | `POST /auth/register` returns 201; `POST /auth/login` returns 401 for a wrong password or an unknown username, 400 without a password and 200 with a working access token |

In tests the rate limiter is turned off and the integration tests delete only their own test user.

## Project structure

```
bulletin_board/
├── prisma/
│   ├── migrations/        # SQL migrations
│   ├── schema.prisma      # User, RefreshToken, Announcement models
│   └── client.ts          # Prisma Client with the pg adapter
├── src/
│   ├── controllers/       # request handlers
│   ├── middleware/        # authenticate, validate, upload (multer), rateLimiter
│   ├── routes/            # auth and announcements routers
│   ├── utils/             # Cloudinary config, password and token helpers
│   ├── validators/        # Zod schemas and OpenAPI registration
│   ├── logger.ts          # pino logger and pino-http middleware
│   └── openapi.ts         # registry, bearerAuth, document generation
├── tests/                 # Vitest unit and integration tests
├── scripts/
│   └── migrate-test.ts    # applies migrations to the test database
├── uploads/               # temporary photo files (not committed)
├── app.ts                 # Express app: middleware, routes, error handling
├── index.ts               # starts the server (tests import app.ts without opening a port)
├── vitest.config.ts       # Vitest config, switches to the test database
├── docker-compose.yml     # PostgreSQL 16
├── prisma.config.ts
├── .env.example
├── package.json
└── tsconfig.json
```

## Scripts

| Command                       | Description                             |
| ----------------------------- | --------------------------------------- |
| `npm run dev`                 | start with auto-restart (`tsx --watch`) |
| `npm start`                   | start without auto-restart              |
| `npm test`                    | run tests in watch mode                 |
| `npx vitest run`              | run tests once                          |
| `npm run prisma:migrate`      | create and apply migrations             |
| `npm run prisma:migrate:test` | apply migrations to the test database   |
| `npm run prisma:generate`     | generate the Prisma Client              |
| `npx tsc --noEmit`            | type check                              |

## API documentation

Swagger UI is available at http://localhost:3000/api-docs. To call protected endpoints, log in with `POST /auth/login`, click **Authorize** and paste the `accessToken` without the `Bearer` prefix.

To upload a photo, open `POST /announcements` or `PATCH /announcements/{id}`, make sure `multipart/form-data` is selected in the request body list and pick a file in the `photo` field.

## License

ISC