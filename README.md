# Hostel Management System

A role-based hostel administration system built with Next.js, Prisma, PostgreSQL, and Tailwind CSS.

## Features

- Admin/Warden and Student dashboards
- Student registration, profiles, and account activation
- Building, room, bed, allocation, transfer, check-in, and check-out management
- Fee records, partial payments, overdue tracking, and printable receipts
- Complaint and resolution workflows
- Leave request submission and approval
- Visitor check-in and check-out history
- In-app notifications
- Student, occupancy, fee, complaint, visitor, and payment reports
- CSV exports for operational reports

## Requirements

- Node.js 20 or newer
- pnpm
- PostgreSQL 14 or newer

## Environment

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE"
SESSION_SECRET="replace-with-a-long-random-secret"
SEED_ADMIN_PASSWORD="replace-with-a-strong-password"
```

Generate a session secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Local setup

```powershell
pnpm install
pnpm exec prisma migrate deploy
pnpm exec prisma db seed
pnpm dev
```

Open `http://localhost:3000`.

The seed command creates:

- `admin@hostel.local`
- Password: `SEED_ADMIN_PASSWORD`, or `ChangeMe123!` if not configured

Change or remove the default password immediately after the first login.

## Database changes

Create a migration after editing `prisma/schema.prisma`:

```powershell
pnpm exec prisma migrate dev --name describe_the_change
```

Deploy migrations in production:

```powershell
pnpm exec prisma migrate deploy
```

## Validation

```powershell
pnpm lint
pnpm build
pnpm test:e2e
```

The Playwright suite requires `DATABASE_URL`, `SESSION_SECRET`, a running application server, and Chromium.

Install Chromium with:

```powershell
pnpm exec playwright install chromium
```

## Production deployment

Set `DATABASE_URL`, `SESSION_SECRET`, and `NODE_ENV=production` in the deployment environment.

Run migrations before starting the application:

```powershell
pnpm exec prisma migrate deploy
pnpm build
pnpm start
```

The Next.js standalone build can also be packaged using the included `Dockerfile`:

```powershell
docker build -t hostel-management .
docker run --env-file .env -p 3000:3000 hostel-management
```

Use a managed PostgreSQL database or a persistent container volume. Run regular database backups and test restoration periodically. Do not expose the database publicly.
