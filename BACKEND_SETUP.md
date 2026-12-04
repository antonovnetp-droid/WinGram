# WinGram backend setup

The frontend is connected to the Supabase project in the repository's `backend-config.js` using its public publishable key. The key is designed for browser use; RLS is the security boundary.

## Database

The base schema is in [supabase/schema.sql](./supabase/schema.sql). The connected project has the four application tables and RLS enabled. A follow-up migration moves authorization helper functions into the non-exposed `private` schema, restricts their execution, hardens the trigger functions, and adds `public.messages` to `supabase_realtime`.

## Authentication

WinGram uses virtual-number + password authentication. The number is a login identifier only; the app does not send SMS or verify ownership of a real-world phone number. The frontend calls the `wingram-password-auth` Edge Function for registration; the function creates a confirmed synthetic email identity server-side, while login uses Supabase email/password with a deterministic alias derived from the number. The service-role key remains server-side and must never be added to browser code. In Supabase Authentication URL Configuration, set the Site URL to:

`https://antonovnetp-droid.github.io/WinGram/`

Add that exact URL to the allowed redirect URLs. Keep email confirmation enabled.

## Enable anonymous +888 registration

In Supabase Dashboard open Authentication → Sign In / Providers and enable **Anonymous Sign-Ins**. The app then calls Supabase Auth to create an anonymous user. A database trigger allocates a unique internal WinGram number in the `+888` namespace and creates the profile. The number is not a real telephone number and cannot receive SMS. The username is optional during anonymous registration and can be set later.

Existing anonymous sessions are stored in the browser. From account settings, a signed-in anonymous user can set a password for their server-assigned +888 number. Once that succeeds, the number and password can be used to sign in again. Clearing site data before setting a password still loses access to an anonymous account.

## Current frontend functionality

- Virtual-number sign-up/sign-in with a password (requires the `wingram-password-auth` Edge Function and its database migration).
- Password setup for existing anonymous +888 sessions from account settings.
- No Phone Auth provider or SMS provider is required.
- Profile display after login.
- Load conversations, members and message history for the signed-in user.
- Create a direct chat by entering another user's exact username.
- Send and receive text messages using Supabase Realtime.

To create a username, users can later be given a profile editor; until then the initial profile display name is set during registration. The current user-search flow searches the username field, so direct-chat discovery needs a username to be set in the profile. A profile editor is the next required feature for a usable public launch.

## Group chats

Apply the group migrations in `supabase/migrations/` in timestamp order, including the group RPC hardening, table-write hardening, and group-role migrations. They add server-authorized group creation, membership changes, role management, ownership transfer, and owner-only group deletion. The frontend calls these RPCs; do not grant direct table writes to browser clients.

## Important limitations

This is an early connected prototype, not a production-ready service. Voice/video calls, push notifications, paid gifts/payments, and production-grade account recovery are not implemented. Virtual numbers are not proof of real-world phone ownership. Anyone who knows an available login number can attempt to register it first; users should treat the number as a username and protect the password. The UI does not impersonate Telegram and uses original WinGram branding.

Never add a service-role or secret key to frontend code. Do not share passwords or verification codes. Review security and abuse controls before inviting other people.
