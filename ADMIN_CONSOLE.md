# WinGram admin console

## Roles
- **Creator**: permanent owner-level access. Only Creator can grant or revoke Admin and Moderator roles.
- **Admin**: can view stats, search accounts, verify/unverify accounts, view roles and audit history.
- **Moderator**: can view stats and users and manage verification; cannot grant roles or read the audit log.

Roles are stored in the private database schema. They are never read from editable user metadata. All console commands are allowlisted server-side and mutations are written to the private audit log.

## Console commands
- `/help`
- `/stats`
- `/users [username-or-+888-prefix]`
- `/verify @username`
- `/unverify @username`
- `/roles`
- `/role grant @username admin`
- `/role grant @username moderator`
- `/role revoke @username`
- `/audit` (Creator and Admin only)

Role grant/revoke commands are Creator-only. Use the user's exact @username or WinGram +888 number.

## Password sign-in
The login panel supports email/password registration and email-or-phone/password sign-in. Existing phone accounts can set a password in Settings → Account and then sign in with their phone number in international format. Email registration requires the user to confirm the email address. Passwords are managed by Supabase Auth; the application does not store raw passwords.

## Interface customization
Themes, accent color, chat background, message font size, compact chat list, and Enter-to-send preference are stored locally and synchronized to the signed-in account through private preference storage.
