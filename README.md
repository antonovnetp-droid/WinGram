# WinGram

WinGram is an independent, responsive web messenger prototype.

## Current implementation

- Responsive Telegram-inspired messenger layout with original WinGram branding for desktop and mobile.
- Phone-number sign-up/sign-in with searchable country picker (flags and calling codes) and SMS OTP verification (requires an SMS provider configured in Supabase).
- Optional anonymous WinGram IDs in the internal +888 namespace; uniqueness is enforced by PostgreSQL (requires Anonymous Sign-Ins enabled).
- Email/password fallback for existing accounts.
- Profiles, conversation membership and message history stored in Supabase.
- Realtime message inserts through Supabase Realtime.
- Row Level Security policies for profile, conversation, membership and message access.
- Local demo mode remains available when Supabase configuration is absent.

## Deploy

The repository is configured for GitHub Pages from the `main` branch and repository root:

https://antonovnetp-droid.github.io/WinGram/

## Backend

The connected Supabase project uses `supabase/schema.sql` plus the migration that moves authorization helpers into a non-exposed schema and enables Realtime for messages. Setup notes: [BACKEND_SETUP.md](./BACKEND_SETUP.md).

The browser config file `backend-config.js` contains only the Supabase project URL and publishable key. These values are intended to be public; never put a database password, service-role key, or secret key in this repository.

## Limitations

This is an early functional foundation, not a production-ready messenger. Direct chats and text messages are connected. Group management, calls, file uploads, push notifications, gifts/payments, moderation, account recovery hardening, and a production admin console are not implemented. Email confirmation and redirect URLs must be configured in Supabase Auth. Review RLS and operational security before inviting users.
