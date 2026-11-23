# Project Management SaaS — Backend

REST API for a multi-tenant project management platform. Users create **organizations**, form **teams**, and run **projects** with **sprints** and **tasks**. Tasks support **comments**, **file attachments** and an automatic **activity log**. The API also handles **project bookings** paid through **bKash**.

## Tech stack

| Area | Technology |
| --- | --- |
| Runtime / framework | Node.js, Express 5, TypeScript (ES modules) |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Cache | Redis (bKash tokens, password-reset OTPs) |
| Auth | JWT (access + refresh tokens in HTTP-only cookies or `Authorization` header), Google sign-in |
| Validation | Zod |
| File uploads | Multer (memory storage) → Cloudinary |
| Email | Nodemailer (SMTP) |
| Payments | bKash Tokenized Checkout |
| Lint / format | Biome |

## Project structure

```
prisma/
  schema/            # one .prisma file per model
  migrations/
src/
  server.ts          # connects DB + Redis, seeds admin users, starts server
  app.ts             # express app, middleware, route mounting
  generated/prisma/  # generated Prisma client
  app/
    config/          # env variables
    lib/             # prisma, redis, bkash, cloudinary, multer, nodemailer, google auth
    middleware/      # auth (JWT + roles), validateRequest (Zod), error handlers
    utils/           # access checks, activity logging, pagination, seeds, response helper
    errors/          # AppError
    module/          # feature modules: auth, user, booking, organization, team,
                     # project, sprint, task, comment, attachment, activity
```

Each module has its own `route → controller → service` files, plus `validation` (Zod schemas) and `interface` where needed.

## Getting started

### Prerequisites

- Node.js 20+
- A PostgreSQL database
- A Redis instance (local or hosted)
- Cloudinary, SMTP and bKash sandbox credentials. Each is only needed for the features that use it.

### Installation

```bash
git clone https://github.com/HasiburRahmanDev/project-management-saas--backend.git
cd project-management-saas--backend
npm install
```

Create a `.env` file in the project root (see [Environment variables](#environment-variables)), then run:

```bash
npx prisma migrate dev   # apply migrations and generate the Prisma client
npm run dev              # start the dev server with hot reload
```

The server runs at `http://localhost:<PORT>`, and every endpoint is under `/api/v1`.

On startup the server creates two accounts from `.env` if they don't exist: an **OWNER** (`SUPER_ADMIN_*`) and an **ADMIN** (`TESTER_ADMIN_*`). If Redis is unreachable at startup, the server still starts and reconnects to Redis when it is first needed.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start in watch mode with `tsx` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled build |
| `npm run lint:check` / `lint:write` | Lint with Biome |
| `npm run format:check` / `format:write` | Format with Biome |

## Environment variables

```env
NODE_ENV=development
PORT=8000
DATABASE_URL=postgresql://user:password@localhost:5432/pm_saas

# Allowed CORS origin; also used for redirects after bKash payment
FRONTEND_URL=http://localhost:3000

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=1d
JWT_REFRESH_EXPIRES_IN=7d
BCRYPT_SALT_ROUNDS=10

GOOGLE_CLIENT_ID=

# Accounts seeded on startup
SUPER_ADMIN_NAME=
SUPER_ADMIN_EMAIL=
SUPER_ADMIN_PASSWORD=
TESTER_ADMIN_NAME=
TESTER_ADMIN_EMAIL=
TESTER_ADMIN_PASSWORD=

REDIS_USER=default
REDIS_PASSWORD=
REDIS_HOST=localhost
REDIS_PORT=6379

SMTP_USER=
SMTP_PASSWORD=
EMAIL_SENDER=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

BKASH_BASE_URL=
BKASH_USERNAME=
BKASH_PASSWORD=
BKASH_APP_KEY=
BKASH_APP_SECRET=
# Public base URL of this API; the callback path is appended automatically
BKASH_CALLBACK_URL=http://localhost:8000
```

## Authentication

Login, register, Google sign-in and refresh-token responses set `accessToken` and `refreshToken` cookies. They also return both tokens in the response body. A protected route accepts the token in either of two places:

- the `accessToken` cookie, or
- an `Authorization: Bearer <accessToken>` header.

Password reset is a two-step flow. `forgot-password` emails a 6-digit OTP that is valid for 5 minutes. `reset-password` checks that OTP and sets the new password.

## Roles & permissions

- **Platform roles** (`User.role`): `OWNER`, `ADMIN`, `MANAGER`, `MEMBER`. New users are `MEMBER`.
  - `OWNER` and `ADMIN` bypass every membership check.
  - Only `OWNER`, `ADMIN` and `MANAGER` can create organizations.
- **Organization owner**: the user who created the organization. They manage it, its teams and its members' roles.
- **Team roles** (`TeamMember.role`):
  - `LEAD` manages projects, sprints and team members.
  - `MEMBER` works on tasks, comments and attachments.

Task, comment and attachment changes are written to the activity log automatically.

## API reference

Base URL: `/api/v1`. Routes marked 🔒 need authentication.

### Auth — `/auth`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST | `/register` | `{ name, email, password }` (password at least 8 characters) |
| POST | `/login` | `{ email, password }` |
| GET 🔒 | `/me` | — |
| POST | `/refresh-token` | — (uses the `refreshToken` cookie) |
| POST | `/google` | `{ tokenId }` |
| POST | `/forgot-password` | `{ email }` |
| POST | `/reset-password` | `{ email, otp, newPassword }` |
| POST | `/logout` | — |

### User — `/user`

| Method | Endpoint | Body |
| --- | --- | --- |
| PATCH 🔒 | `/profile-image` | multipart: `profileImage` (file) |

### Organizations — `/organizations`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ name, description? }` |
| GET 🔒 | `/` | — |
| GET 🔒 | `/:id` | — |
| PATCH 🔒 | `/:id` | `{ name?, description? }` |
| DELETE 🔒 | `/:id` | — |

### Teams — `/teams`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ name, organizationId }` |
| GET 🔒 | `/?organizationId=` | — |
| GET 🔒 | `/:id` | — |
| PATCH 🔒 | `/:id` | `{ name }` |
| DELETE 🔒 | `/:id` | — |
| POST 🔒 | `/:id/members` | `{ email, role? }` (role: `LEAD` or `MEMBER`) |
| PATCH 🔒 | `/:id/members/:userId` | `{ role }` |
| DELETE 🔒 | `/:id/members/:userId` | — |

### Projects — `/projects`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ name, description?, teamId }` |
| GET 🔒 | `/` | — |
| GET 🔒 | `/:id` | — |
| PATCH 🔒 | `/:id` | `{ name?, description? }` |
| DELETE 🔒 | `/:id` | — |

Query parameters for `GET /`: `teamId`, `organizationId`, `searchTerm`, `page`, `limit`, `sortBy`, `sortOrder`.

### Sprints — `/sprints`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ name, projectId, goal?, startDate?, endDate? }` |
| GET 🔒 | `/?projectId=` | — (`projectId` is required) |
| GET 🔒 | `/:id` | — |
| PATCH 🔒 | `/:id` | `{ name?, goal?, startDate?, endDate? }` |
| DELETE 🔒 | `/:id` | — |

`endDate` must be on or after `startDate`.

### Tasks — `/tasks`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ title, projectId, description?, sprintId?, assigneeId?, status?, priority?, dueDate? }` |
| GET 🔒 | `/` | — |
| GET 🔒 | `/my-tasks` | — |
| GET 🔒 | `/:id` | — |
| PATCH 🔒 | `/:id` | the create fields except `projectId`, all optional |
| PATCH 🔒 | `/:id/status` | `{ status }` |
| DELETE 🔒 | `/:id` | — |

- `status`: `TODO`, `IN_PROGRESS`, `REVIEW` or `DONE`.
- `priority`: `LOW`, `MEDIUM`, `HIGH` or `CRITICAL`.
- Query parameters for `GET /`: `projectId`, `sprintId` (a sprint id, or `backlog` for tasks without a sprint), `status`, `priority`, `assigneeId`, `searchTerm`, `page`, `limit`, `sortBy`, `sortOrder`.

### Comments — `/comments`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/` | `{ taskId, content }` |
| GET 🔒 | `/task/:taskId` | — |
| PATCH 🔒 | `/:id` | `{ content }` |
| DELETE 🔒 | `/:id` | — |

### Attachments — `/attachments`

| Method | Endpoint | Body |
| --- | --- | --- |
| POST 🔒 | `/task/:taskId` | multipart: `file` (max 10 MB) |
| GET 🔒 | `/task/:taskId` | — |
| DELETE 🔒 | `/:id` | — |

### Activities — `/activities`

| Method | Endpoint |
| --- | --- |
| GET 🔒 | `/me` |
| GET 🔒 | `/task/:taskId` |
| GET 🔒 | `/project/:projectId` |

These endpoints are paginated with `page` and `limit`.

### Booking — `/booking`

| Method | Endpoint | Body |
| --- | --- | --- |
| GET 🔒 | `/my-bookings` | — |
| POST 🔒 | `/project-booking` | — |
| POST 🔒 | `/pay-booking` | `{ bookingId }` |
| POST 🔒 | `/cancel-booking` | `{ bookingId }` |
| GET | `/project-booking/payment/callback` | — (called by bKash, not by clients) |

**Payment flow:**

1. `project-booking` creates a `PENDING` booking (৳1200) and returns a bKash payment URL. If the user closes that page, `pay-booking` starts a new payment for the same booking.
2. After payment, bKash calls the callback. The server then:
   - executes the payment,
   - marks the booking `CONFIRMED` and the payment `PAID`,
   - redirects to `FRONTEND_URL/dashboard/my-projects?status=<success|failure|cancel>`.
3. `cancel-booking` cancels the booking and refunds a paid booking through bKash. Bookings that are `IN_PROGRESS` or `COMPLETED` can't be cancelled.

## Response format

Successful responses have this shape:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Tasks fetched successfully",
  "data": {},
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
}
```

`meta` appears only on paginated list endpoints. Errors return `success: false` with a `message`. In development, errors also include the stack trace.
