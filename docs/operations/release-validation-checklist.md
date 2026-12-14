# Release validation checklist

The exact commands, expected results, migration order, rollback and known gaps
for shipping a change. Written from the CI workflow
(`.github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml`), the repo
scripts and `docs/foundations/release-validation.md`. Nothing is deployed here.

## Checklist

| Step | Command | Expected | Owner | Stops a release when |
| --- | --- | --- | --- | --- |
| Install | `npm ci` and `npm ci --prefix api` | exit 0 | CI | a lockfile is out of date or a dependency fails |
| Docs | `npm run check:docs` | "Documentation checks passed." | CI | a maintained Markdown check fails |
| Lint | `npm run lint` | exit 0, zero warnings | CI | any warning (the limit is 0) |
| Focused tests | `npx vitest run <touched test files>` | all pass | author | a touched test fails |
| Full tests | `npx vitest run` (CI shards it) | all pass except the documented ICU baseline | CI | a non-baseline test fails |
| Typecheck | `npx tsc -b --pretty false` (CI: part of build) | exit 0 | author | any type error |
| Build | `npm run build` (`tsc -b && vite build`, then sitemap and prerender) | exit 0 | CI | the build or a prerender fetch fails |
| Artifact | production-artifact validation step | pass | CI | a forbidden secret or file ships |
| Plan checks | `npm run check:plan`, `npm run check:evidence -- --session <id>` | consistent / satisfied | author | a tracker or evidence check fails |

## Migration order and preconditions

1. A migration is applied to the deployed database **before** the frontend that
   depends on it ships. A frontend released first calls a missing RPC.
2. Migrations are timestamp-ordered and never edited after application; a fix
   is a new migration.
3. A view rebuild keeps existing column order, appends new columns, and keeps
   `security_invoker = false` with the existing revoke/grant.
4. Replay the full migration set on disposable Postgres (parrot) before
   applying, and run the role-level acceptance cases for the change.
5. Applying to production needs explicit owner approval; it is not part of the
   build.

## Rollback per change class

| Class | How to roll back | Limit |
| --- | --- | --- |
| Code | revert the commit and redeploy the previous artifact | the previous build must still be available in the deploy history |
| Migration | forward-fix with a new migration that restores the prior shape | a dropped column or data cannot be restored from the schema alone; restore from backup when data changed |
| Storage | delete or restore the object through the storage API | objects already served publicly may have been copied |
| Configuration | restore the previous value in the platform settings or environment | secrets rotate, so an old secret may be revoked already |

## Gap list

- Production `azd`/SWA deploy and migration application are manual owner steps, not checked by this session.
- Integrity report is advisory only; it does not stop a release.
- The full test suite has no per-shard baseline recorded here; the ICU mismatch baseline lives in `docs/plans/phases-rules.md`.
- Smoke testing after deploy is manual; no automated production smoke exists.
- Edge functions are deployed separately from the frontend artifact.
