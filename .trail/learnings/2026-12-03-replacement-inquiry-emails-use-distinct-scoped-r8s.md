---
title: Replacement inquiry emails use distinct scoped links
author: R8S
date: 2026-12-03
branch: main
id: l-6c191508
scope: repo
status: active
src: agent
---

## Decided
- `instructor_inquiry_guest_replace` sends one distinct link per matching inquiry, including inquiries for different instructors. Each link exchanges into a session scoped to its inquiry.
- `instructorInquiryLinkToken` derives replacement tokens from the notification and inquiry IDs; the database stores only SHA-256 hashes. Stable tokens and idempotency keys make delivery retries safe.
## Watch out
- `instructor_inquiry_notification_finish` revokes old links only after replacement delivery is recorded as sent; active sessions survive replacement.
