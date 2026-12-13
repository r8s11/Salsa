# Release validation

## Purpose

State the checks a change must pass before it ships. Use it before you call a task
complete or deploy a build.

## Scope

Covers code, documentation, database ordering and deployment. It does not cover a
single workflow's acceptance criteria; those belong to its playbook.

## Rules

1. Run the smallest check that covers the change. Then run the release gates below
   for a change that touches a shared mechanism.
2. A passing build is not proof of behaviour. State what you ran and what you did
   not run.
3. Apply a migration to the deployed database before you deploy a frontend that
   needs it.
4. Never edit an applied migration. Add a new timestamp.
5. Database testing runs on parrot. If parrot is unavailable, report the blocked
   check. Do not start a local database or use production instead.
6. A public view keeps its column order, appends new columns and keeps its
   `security_invoker` and grants.
7. Reuse recorded passing evidence for unchanged files. Do not repeat a passing
   check.
8. Documentation changes run `npm run check:docs`. Plan changes run
   `npm run check:plan`.
9. A claim of completion names the tested commit or working-tree state, the
   command and the result.

### Gates

| Gate | Command | Blocks |
| --- | --- | --- |
| Types and build | `npm run build` | Deploy |
| Unit and component | `npx vitest run` | Deploy |
| Lint | `npm run lint` | Deploy |
| Documentation | `npm run check:docs` | Deploy |
| Plan records | `npm run check:plan` | Task completion |
| Acceptance evidence | `npm run check:evidence -- --session <id>` | Task completion |
| Storage, without Docker | `npm run verify:storage:no-docker` | Media changes |
| Prerender | part of `npm run build` postbuild | Route or metadata changes |

### Deployment order

1. Migration applied and verified on the target database.
2. Frontend built from the merged commit.
3. Postbuild prerender and sitemap generated.
4. Deploy through the existing workflow, or the container image.
5. Smoke check the public routes and the changed page.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Scripts and commands | `package.json` |
| Prerender and sitemap | `scripts/public-routes/` |
| Database rules | `AGENTS.md` → **Database changes** |
| Environment and build failure | `AGENTS.md` → **Environment** |
| Deployment targets | `staticwebapp.config.json`; `Dockerfile`; `.github/workflows/` |
| Evidence rules | `docs/plans/phases-rules.md` |
| Projection security test | `supabase/migrations/public_projections.test.ts` |
| Documentation check | `scripts/check-docs.mjs` |

## Verification status

The scripts, workflow list and deployment files were named from `package.json` and
`AGENTS.md` on 2026-12-12. This contract was not itself used to release anything.
No gate was run for it except the documentation check.

## Related sessions

414 owns this contract. Consumers: all sessions that ship.

## Ownership

Session 414. A new gate or a changed deployment step updates this table.

## Known gaps

- No staging environment is documented. Every release check is local or
  production-adjacent.
- No automated browser regression exists, so a route change is proven by
  screenshots only.
- The Azure Functions handler in `api/` has its own checks that are not listed
  here. Read `docs/operations/seo-and-itineraries.md` before you change it.
- Rollback steps for a failed migration are not written in this repository.
- No gate proves that a view's column order is unchanged.

## Last verification date

2026-12-12.

## Session 414 verification (2026-12-13)

Commands are those in repository `AGENTS.md`/`package.json` (run from repo root): `npm run check:docs`, `npm run check:plan`, `npm run check:evidence -- --session <id>`, focused `npx vitest run <file>`, `npm run lint`, `npm run build`. Database checks run on parrot disposable instances only, never production (repo rule). Order: docs/plan checks → focused tests → lint/build → evidence → complete/release → commit/push. Remaining gaps unchanged: no staging environment, no automated browser regression, migration rollback steps unwritten, no column-order gate.
