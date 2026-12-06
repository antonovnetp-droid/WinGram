# Changelog

## 1.0.3 — 2026-12-06

- Added accessible show/hide controls to password inputs.
- Refreshed the sign-in card and Admin Console styling, including mobile layouts and keyboard focus states.
- Added the `/passwords` Admin Console information command. It explicitly states that account passwords cannot be viewed or disclosed.
- Added contract tests for password visibility and the safe admin command.

Security note: the console never exposes passwords or password hashes.
