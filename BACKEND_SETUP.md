# WinGram backend setup

The frontend is connected to the Supabase project in the repository's `backend-config.js` using its public publishable key. The key is designed for browser use; RLS is the security boundary.

## Database

The base schema is in [supabase/schema.sql](./supabase/schema.sql). The connected project has the four application tables and RLS enabled. A follow-up migration moves authorization helper functions into the non-exposed `private` schema, restricts their execution, hardens the trigger functions, and adds `public.messages` to `supabase_realtime`.

## Authentication

WinGram currently supports email/password registration and login. New accounts choose a unique username (3–24 Latin letters, digits or underscores); this is used to find people for direct chats. Passwords must be at least 10 characters. With email confirmation enabled, a new user must confirm their email before signing in. In Supabase Authentication URL Configuration, set the Site URL to:

`https://antonovnetp-droid.github.io/WinGram/`

Add that exact URL to the allowed redirect URLs. Keep email confirmation enabled.

## Current frontend functionality

- Sign-up and sign-in screens.
- Profile display after login.
- Load conversations, members and message history for the signed-in user.
- Create a direct chat by entering another user's exact username.
- Send and receive text messages using Supabase Realtime.

To create a username, users can later be given a profile editor; until then the initial profile display name is set during registration. The current user-search flow searches the username field, so direct-chat discovery needs a username to be set in the profile. A profile editor is the next required feature for a usable public launch.

## Important limitations

This is an early connected prototype, not a production-ready service. No group-management UI, voice/video calls, file uploads, push notifications, gifts/payments, moderation tools, account recovery UX, or admin console are implemented. The app does not verify phone-number ownership and does not reserve phone numbers. Do not treat unverified phone numbers as account identities.

Never add a service-role or secret key to frontend code. Do not share passwords or verification codes. Review security and abuse controls before inviting other people.
