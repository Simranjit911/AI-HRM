# Database migrations

Prisma migrations are the source of truth for schema and additive index changes.

## Local development

After changing `prisma/schema.prisma`, create and review a migration:

```bash
bun x prisma migrate dev --name descriptive_change
bun x prisma validate
```

Commit the generated directory under `prisma/migrations/` together with the schema change. Review the SQL before applying it.

## Staging and production

Apply committed migrations with:

```bash
bun x prisma migrate deploy
bun x prisma migrate status
```

Run this once per deployment against the intended `DATABASE_URL`/`DIRECT_URL`. Do not use `prisma db push` for staging or production, and do not edit the `_prisma_migrations` table manually.

The current read-path indexes are additive only: they create no records, delete no records, and do not alter leave, attendance, notification, or audit semantics.

## Recovery and verification

If deployment reports a failed migration, stop the release and inspect the migration SQL and database state before retrying. Never mark a migration applied manually without verifying the SQL was fully applied. Use the application smoke checks after deployment: dashboard load, leave creation/approval, notification count, and AI confirmation.
