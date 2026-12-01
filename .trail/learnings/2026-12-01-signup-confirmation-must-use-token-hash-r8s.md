---
title: "Signup confirmation must use token-hash verification, not the PKCE email redirect"
author: R8S
date: 2026-12-01
branch: main
id: l-58be83c8
scope: repo
status: active
src: agent
touches:
  - ".opencode/opencode.json"
  - ".opencode/plugins/graphify.js"
  - Findings.md
  - design/components/README.md
  - docs/user-guides/dancers.md
  - index.html
  - package-lock.json
  - package.json
  - src/components/desk/Desk.tsx
  - src/features/auth/pages/AuthCallback.test.tsx
---

## Decided
- Signup emails link to our own /auth/confirm page with the token hash in the URL fragment. The page calls verifyOtp({ token_hash, type: "signup" }) only after the person selects Confirm email. That POST returns a session directly, so it works in any browser and survives link scanners.
- An inline script at the top of index.html moves the token out of the address bar into sessionStorage before Umami or PostHog load. Its CSP hash is listed in staticwebapp.config.json; change both together.
## Tried and ruled out
- The PKCE redirect (GET /auth/v1/verify then exchangeCodeForSession on /auth/callback) needs the code verifier saved by the signup browser. It fails client-side, with no /token request in auth logs, when the link opens in another browser. auth-js 2.117 _removeSession also deletes every PKCE verifier when a stale stored session hits refresh_token_not_found, so it can fail in the same browser too.
## Watch out
- Pushing to main never redeploys Edge Functions. Production ran send-auth-email v11 from Sep 13, 2026, three days older than the repo's /auth/confirm builder, until it was deployed explicitly.
In the code: src/features/auth/pages/ConfirmSignupPage.tsx, src/lib/authConfirmLink.ts, index.html, supabase/functions/send-auth-email/index.ts.
