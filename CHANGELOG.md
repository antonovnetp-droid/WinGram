# Changelog

## 1.0.4 — 2026-12-06

- Added `/reset-password @username` to Admin Console. It checks the target account and explains the supported recovery path without changing credentials.
- Added server-side authorization and audit logging for password-recovery availability checks.
- Documented that current virtual-number accounts use non-deliverable internal login aliases; e-mail recovery is unavailable until a verified recovery address is added.

Security note: the console never exposes passwords, password hashes, reset tokens, or recovery secrets.

## 1.0.3 — 2026-12-06

- Added accessible show/hide controls to password inputs.
- Refreshed the sign-in card and Admin Console styling, including mobile layouts and keyboard focus states.
- Added the `/passwords` Admin Console information command. It explicitly states that account passwords cannot be viewed or disclosed.
- Added contract tests for password visibility and the safe admin command.

Security note: the console never exposes passwords or password hashes.
