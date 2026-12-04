# WinGram backend setup

The frontend is connected to the Supabase project in the repository's `backend-config.js` using its public publishable key. The key is designed for browser use; RLS is the security boundary.

## Database

The base schema is in [supabase/schema.sql](./supabase/schema.sql). The connected project has the four application tables and RLS enabled. A follow-up migration moves authorization helper functions into the non-exposed `private` schema, restricts their execution, hardens the trigger functions, and adds `public.messages` to `supabase_realtime`.

## Authentication

WinGram now offers phone-number authentication by SMS OTP. Users choose a country calling code (North Korea is +850), enter a number in international E.164 format, receive a real SMS code, and verify it before a session is created. The +888 WinGram account option is shown as a separate authentication method, not as a country calling code. New phone accounts choose a display name and unique username. Email/password remains available as a fallback for existing email accounts. Phone numbers are verified by Supabase Auth; the app never accepts a number as owned merely because it was typed. In Supabase Authentication URL Configuration, set the Site URL to:

`https://antonovnetp-droid.github.io/WinGram/`

Add that exact URL to the allowed redirect URLs. Keep email confirmation enabled.

## Enable anonymous +888 registration

In Supabase Dashboard open Authentication → Sign In / Providers and enable **Anonymous Sign-Ins**. The app then calls Supabase Auth to create an anonymous user. A database trigger allocates a unique internal WinGram number in the `+888` namespace and creates the profile. The number is not a real telephone number and cannot receive SMS. The username is optional during anonymous registration and can be set later.

Anonymous sessions are stored in the browser. Signing out, clearing site data, or using another device loses access to that anonymous account; the +888 number alone is not a login credential and cannot restore it. Supabase recommends CAPTCHA/Turnstile and rate limiting to reduce automated account creation; configure those before public launch.

## Enable SMS phone authentication

In Supabase Dashboard open Authentication → Sign In / Providers → Phone and enable Phone provider. Configure a supported SMS provider and its credentials in Supabase Auth settings. These provider credentials are secrets: enter them only in the Supabase Dashboard, never in GitHub or browser code. Check the provider's sender/region requirements and SMS costs before enabling it. The app can call Supabase phone OTP APIs, but SMS delivery will not work until this provider setup is complete.

## Current frontend functionality

- Phone-number sign-up/sign-in with SMS OTP verification (requires configured SMS provider).
- Anonymous registration with server-generated unique +888 account numbers (requires Anonymous Sign-Ins enabled in Supabase).
- Email/password fallback for existing accounts.
- Profile display after login.
- Load conversations, members and message history for the signed-in user.
- Create a direct chat by entering another user's exact username.
- Send and receive text messages using Supabase Realtime.

To create a username, users can later be given a profile editor; until then the initial profile display name is set during registration. The current user-search flow searches the username field, so direct-chat discovery needs a username to be set in the profile. A profile editor is the next required feature for a usable public launch.

## Group chats

Apply the group migrations in `supabase/migrations/` in timestamp order, including the group RPC hardening, table-write hardening, and group-role migrations. They add server-authorized group creation, membership changes, role management, ownership transfer, and owner-only group deletion. The frontend calls these RPCs; do not grant direct table writes to browser clients.

## Important limitations

This is an early connected prototype, not a production-ready service. Voice/video calls, push notifications, paid gifts/payments, and production-grade account recovery are not implemented. Phone ownership is verified by Supabase SMS OTP before login. Do not share verification codes with anyone. The UI does not impersonate Telegram and uses original WinGram branding.

Never add a service-role or secret key to frontend code. Do not share passwords or verification codes. Review security and abuse controls before inviting other people.
