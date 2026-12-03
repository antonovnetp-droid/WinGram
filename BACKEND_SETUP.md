# WinGram backend setup

The current website is a browser-only prototype. This guide adds a real hosted database and authentication provider using Supabase.

## 1. Create a Supabase project

Create a project in your own Supabase account. Keep the database password private. In **Project Settings → API**, copy the project URL and the public publishable/anon key.

Do not use a service-role key in browser code. Do not send passwords, email login links, or verification codes to anyone.

## 2. Create the database tables and policies

Open the Supabase SQL Editor and run [supabase/schema.sql](./supabase/schema.sql). It creates profiles, conversations, memberships and messages, plus row-level security policies.

The policies are the security boundary: users can read conversations only when they are members, and can send messages only as their own authenticated account.

## 3. Configure the browser client

Copy `backend-config.example.js` to `backend-config.js`, then replace the two placeholders with the project's URL and public publishable/anon key.

The browser adapter in `backend.js` exposes email/password authentication, profile updates, user search, conversation creation, message history and realtime message subscriptions.

The configuration file contains only public client settings. Never commit database passwords or service-role/secret keys.

## 4. Enable authentication protections

In Supabase Authentication settings:
- Enable email confirmation.
- Configure the allowed site URL and redirect URLs for the deployed WinGram domain.
- Keep password and abuse protections enabled.
- Use rate limits appropriate for a public application.

For production, add an email provider and test account recovery before inviting users.

## 5. Deploy the static frontend

The current frontend can be hosted on any static web host that serves the repository root. Add `backend-config.js` as a deployment secret/file during the hosting setup; it is not included in the repository by default.

## Current limitations

This is a backend foundation, not a finished production service. Before public launch, WinGram still needs a fully integrated sign-in screen and chat UI, server-side moderation/reporting, account recovery testing, abuse controls, backups, privacy/terms pages, and security review. Voice/video calls, file storage, push notifications, gifts/payments and a trusted admin console are not implemented.

Phone numbers are intentionally not treated as verified identifiers. If phone login is added later, ownership must be verified by a trusted provider before a number can be reserved. Never implement "first person to type a number owns it".
