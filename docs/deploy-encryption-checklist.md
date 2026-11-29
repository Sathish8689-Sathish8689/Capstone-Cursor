# Production encryption checklist (WU-23 / DR-19 / NFR-01)

Use this checklist before promoting the Task Management stack to a production-like environment. Do **not** treat Path-1 local (no Postgres/SMTP/MinIO) as production-ready.

## Transport

- [ ] TLS terminated at reverse proxy (or Compose ingress) for all public routes (`/`, `/api`, `/sse`)
- [ ] HTTP redirects to HTTPS
- [ ] HSTS enabled where appropriate
- [ ] Cookie `Secure` flag enabled (`COOKIE_SECURE=true` or `NODE_ENV=production`)

## At rest

- [ ] PostgreSQL data volume encrypted (cloud disk encryption or LUKS/BitLocker equivalent)
- [ ] Object storage (MinIO/S3) server-side encryption enabled for profile pictures
- [ ] Local `.data/uploads` **not** used in production (switch to MinIO adapter)
- [ ] Database backups encrypted and access-controlled

## Secrets

- [ ] `DATABASE_URL`, SMTP credentials, MinIO keys, and session secrets stored in a secret manager (not committed)
- [ ] `.env` / Compose secrets rotated from placeholders in `.env.example`
- [ ] Argon2id parameters reviewed for production hardware
- [ ] Auth tokens stored as SHA-256 hashes only (already implemented)

## Application controls

- [ ] Session inactivity 30 minutes verified
- [ ] CSRF synchronizer required on mutating routes (including multipart upload)
- [ ] Rate limits enabled on auth endpoints
- [ ] SSE does not refresh session activity
- [ ] Error responses omit secrets/stack traces (stable `code` envelope)

## Verification evidence

Record date, environment name, and who signed off. Link from Step 7 `verify-report.md` when available.
