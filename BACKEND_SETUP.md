# WinGram backend setup

The frontend is connected to the Supabase project in the repository's `backend-config.js` using its public publishable key. The key is designed for browser use; RLS is the security boundary.

## Database

The base schema is in [supabase/schema.sql](./supabase/schema.sql). The connected Supabase project has a longer migration history than the SQL files currently tracked in this repository. The group metadata/invite migrations added for this release branch are versioned under `supabase/migrations/`, but the earlier group/admin/support migrations still need to be exported and committed as a reproducible baseline. **Do not use this repository alone to provision a fresh production database yet.** The live project remains the current schema reference until that baseline is completed.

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
- Phone-number sign-in with SMS OTP or phone + password after a verified phone account has set a password.
- Profile display after login.
- Load conversations, members and message history for the signed-in user.
- Create a direct chat by entering another user's exact username.
- Send and receive text messages using Supabase Realtime.

Users can edit their display name, username and profile avatar from the profile screen. User discovery requires a username to be set.

## Group chats

The connected database includes the historical group migrations `20261204132742` through `20261204133152` (core, RPC hardening, table-write hardening and roles), followed by the versioned migrations in this repository:

- `20261204134321_wingram_group_owner_delete.sql`
- `20261204134355_wingram_group_details_and_invites.sql`
- `20261204134856_wingram_group_invite_serialization.sql`
- `20261204135144_wingram_group_membership_locking.sql`
- `20261204135246_wingram_group_avatar_path_validation.sql`
- `20261204135401_wingram_conversation_preview_batching.sql`

These provide owner-only deletion, group descriptions and avatars, hashed expiring invitation tokens, atomic invite rotation and authenticated joining. Group avatar objects are public; only group owners/admins may upload or remove them. Do not grant browser clients direct writes to group tables.

**Migration-source gap:** the four historical group SQL files are not currently present in this repository even though their versions are recorded in the connected database. Export and commit those exact historical migrations before using this repository to create another database. Do not guess or recreate a production schema from the frontend.

## Important limitations

The app is not yet a production-ready 1.0 service: end-to-end encryption, voice/video calls, push notifications, paid gifts/payments and production-grade anonymous-account recovery are not implemented. Before public launch, enable leaked-password protection in Supabase Auth, configure CAPTCHA/Turnstile and rate limits, verify the SMS provider, review RLS and Storage policies, and test database backups and restore procedures. Phone ownership is verified by Supabase SMS OTP. Never share verification codes. WinGram uses original branding and is not affiliated with Telegram.

Never add a service-role or secret key to frontend code. Do not share passwords or verification codes. Review security and abuse controls before inviting other people.
