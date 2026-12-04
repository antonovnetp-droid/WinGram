# WinGram 1.0 release gate

Status: **Not ready for public 1.0 yet.** This branch adds group details, avatars and invitation links and begins automated checks. It is not a certification of production readiness.

## Completed in this branch

- Group descriptions and avatars with database-side owner/admin authorization.
- Public group-avatar bucket with authenticated role checks for upload and removal.
- Invitation links use 256-bit random tokens; only SHA-256 hashes are stored in the private schema.
- Invitation links expire after seven days by default. Creating a replacement revokes the previous link.
- Invite redemption requires a signed-in WinGram session and enforces the 100-member group limit.
- Owner-only group deletion migration is applied to the connected Supabase project.
- Batched conversation previews replace the former per-conversation request loop.
- CI checks JavaScript syntax and group-feature contracts, including invite hashing, membership locking, avatar path validation and preview batching.

## Release blockers

- Export and commit the missing historical Supabase migrations (including group core/roles and admin/support/auth changes) so a new project can be provisioned reproducibly.
- Enable leaked-password protection in Supabase Auth and configure CAPTCHA/Turnstile, SMS provider limits and abuse monitoring.
- Verify every RLS and Storage policy with separate owner, admin, member, non-member and anonymous-account sessions.
- Implement or explicitly defer end-to-end encryption; current messages are not end-to-end encrypted.
- Implement or explicitly defer voice/video calls, push notifications and recoverable anonymous accounts.
- Test backup/restore, rate limits, storage cleanup, concurrent invite redemption, and failure recovery.
- Run browser end-to-end tests on desktop and mobile, accessibility checks, and signed Android/Windows release builds.
- Establish monitoring, incident response, privacy/retention policy, and a rollback plan.

## Acceptance criteria

Do not publish version 1.0.0 until all release blockers are either completed or explicitly removed from the product scope, all CI checks pass, and a human has completed real-device acceptance testing.
