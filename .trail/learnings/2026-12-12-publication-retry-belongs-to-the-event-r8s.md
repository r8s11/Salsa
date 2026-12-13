---
title: Publication retry belongs to the event submission materializer
author: R8S
date: 2026-12-12
branch: main
id: l-b600bbd3
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - docs/foundations/workflow-lifecycle.md
---

## Decided
- `approve_event_submission` and `publish_own_event_submission` reuse `materialize_event_submission` because a shared submission-row lock and replay result preserve one linked event, even though the callers have different eligibility rules.

## Tried and ruled out
- Treating status labels as a shared state machine would conflate public event eligibility with submission approval, and would risk reopening an approved submission on event takedown.

## Watch out
- `submissionsRepo.updateSubmission` is a separate RLS-governed write. Approval-path regression evidence does not prove all direct desk transitions.
