<!-- Modified 2026-12-03: documented GPL-2.0-or-later source adaptation. -->
# WinGram

WinGram is an independent, responsive web messenger prototype. This repository is distributed under **GNU GPL v2 or later**; see [LICENSE](./LICENSE).

The project includes a web adaptation of selected interface structures from Telegram for Android 11.4.2 (build 5469). It is unofficial and is not affiliated with Telegram. Attribution, source paths, and adaptation notes are in [SOURCE_ORIGIN.md](./SOURCE_ORIGIN.md) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## Current implementation

- StormGram-style appearance settings with five palettes, custom accent and conversation-background colors, chat density and message text-size controls; preferences sync to the signed-in account.
- Chat information dialog with member list, and message actions for editing/deleting own messages, emoji reactions, and private media uploads.


- Authenticated chat media: private Supabase Storage uploads for images, documents, audio and video (up to 25 MB), with member-only signed links and uploader-scoped deletion.
- Message interactions: per-user emoji reactions, edit and delete controls for your own messages, and edited timestamps. Requires the matching Supabase migration.


- Telegram Android 11.4.2 interface-port foundation: responsive app shell, Android-style action bars, 74 px dialog-list rhythm, navigation drawer structure, and a license/source information screen. This is a staged web adaptation; not every native Android screen or behavior has been ported yet.
- StormGram-inspired dark UI skin based on the `night.attheme` palette from the supplied source archive, applied across the chat list, conversation, composer, account menu, authentication, friends, gifts, profile, wallet, NFT-style collectibles and Creator Console.
- Anonymous WinGram account registration with a server-generated unique +888 account number (no phone or SMS; requires Anonymous Sign-Ins enabled in Supabase).
- Phone-number sign-up/sign-in with searchable country picker (flags and calling codes, including North Korea +850) and SMS OTP verification (requires an SMS provider configured in Supabase).
- Phone-number sign-in with SMS OTP or phone + password. Passwords can be set from account settings after signing in with a verified phone number. Email-based sign-in and email password recovery are not part of the current authentication flow.
- Profiles, conversation membership and message history stored in Supabase.
- Realtime message inserts through Supabase Realtime.
- Friend-only gift sending, a Telegram-inspired gift picker, rarity categories, and a received-gift collection.
- Received gifts can be locally upgraded with randomized collectible-style attributes, pinned (up to six), or hidden from the profile display; these presentation settings are browser-local.
- Wallet-style dashboard with demo account identity, asset overview and activity tab. Add/send/swap controls explain that real transactions are unavailable; it never connects to a blockchain or holds funds.
- Demo collectible shop with local demo-Star balance and purchase buttons; items are browser-local collectibles, not on-chain NFTs and have no monetary value.
- Multiple anonymous account sessions on one browser profile, with a local account switcher.
- Server-authorized Admin Console with command history, account search, statistics, user verification, role listing and an audit log. Creator can grant or revoke Admin and Moderator roles; role checks are performed by private server-side tables and RPCs, not editable profile metadata.
- Creator-only tools can grant or deduct internal demo Stars and TON DEMO units for a selected account or through console commands; each change is server-authorized and recorded in a private audit ledger. Users can view their own demo balances and recent history. These balances have no monetary value and are not connected to Telegram Stars, TON blockchain, wallets, or payments.
- Row Level Security policies for profile, conversation, membership and message access.
- Local demo mode remains available when Supabase configuration is absent.


### Using the Admin Console

Open the main menu and choose **Creator Console** after signing in with an account that has a server-assigned role.

Available commands:

- `/help` — command reference
- `/stats` — account and role counts
- `/users [prefix]` — search accounts
- `/user @username` — account details
- `/verify @username` and `/unverify @username` — manage verified badges
- `/balance @username` — view demo Stars / TON balances
- `/support` — support-thread counts
- `/roles` and `/audit` — role list and administrative audit history
- `/role grant @username admin|moderator` and `/role revoke @username` — Creator-only role management
- `/stars grant|deduct @username amount [reason]` and `/ton grant|deduct @username amount [reason]` — Creator-only demo-balance operations

Creator can assign or revoke Admin and Moderator roles. Admins can moderate verified badges and use the read-only account/support commands. Moderators have a narrower command set. Role checks happen in PostgreSQL against private tables; changing browser storage or profile metadata does not grant privileges.

## Android APK\n\nThe repository includes a Capacitor Android wrapper. Run the `Build Android APK` GitHub Actions workflow to generate an installable debug APK artifact. The APK opens the hosted WinGram site and therefore requires an internet connection. It is a debug build, not a Play Store-signed release.\n\n## Windows EXE

The repository includes an Electron desktop wrapper. Run the `Build Windows EXE` GitHub Actions workflow to create a Windows NSIS installer artifact. The installer opens the hosted WinGram site, so an internet connection is required. This is an unsigned installer build, not a Microsoft Store package.

## Deploy

The repository is configured for GitHub Pages from the `main` branch and repository root:

https://antonovnetp-droid.github.io/WinGram/

## Backend

The connected Supabase project uses `supabase/schema.sql` plus the migration that moves authorization helpers into a non-exposed schema and enables Realtime for messages. Setup notes: [BACKEND_SETUP.md](./BACKEND_SETUP.md).

The browser config file `backend-config.js` contains only the Supabase project URL and publishable key. These values are intended to be public; never put a database password, service-role key, or secret key in this repository.

## Limitations

WinGram is still an early connected messenger, not a production-ready 1.0 release. Anonymous +888 accounts are tied to the current browser session and cannot be recovered after sign-out, cleared site data or switching devices; use verified phone sign-in for a recoverable account. The app does not currently provide end-to-end encryption, voice/video calls, push notifications, paid gifts/payments, blockchain wallet integration, on-chain NFTs, account suspension/appeals or production-grade account recovery. Drafts and dialog preferences are browser-local and do not sync across devices. Multi-account sessions are browser-local and subject to Supabase Auth rate limits. WinGram gifts and TON/Stars balances are demos with no monetary value and are not Telegram assets. Before public launch, configure an SMS provider, enable leaked-password protection, CAPTCHA and rate limits, test backups and recovery, and review all RLS/storage policies.


## Telegram Android source adaptation

The interface port is based on the user-supplied Telegram Android 11.4.2-5469 source archive. See [SOURCE_ORIGIN.md](./SOURCE_ORIGIN.md) for the adapted component map and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for attribution. Changes made to adapted WinGram files are dated in their file headers. The complete corresponding WinGram source is this public repository.

## License

WinGram is licensed under GNU GPL version 2 or (at your option) any later version. The full license text is in [LICENSE](./LICENSE). Third-party components retain their own licenses as listed in the notices file.


## Full interface port tracker

The complete web-port scope, source inventory, phases, and parity checklist are tracked in [TELEGRAM_UI_PORT.md](./TELEGRAM_UI_PORT.md). The work is incremental; the current UI is not yet a full screen-for-screen port.


## Conversation UI port

The current web adaptation includes Telegram Android-style grouped incoming/outgoing message bubbles, date separators, timestamps, context actions, reactions, and image/video/audio/document attachment presentation. Images open in a lightbox. These are browser adaptations of selected `ChatMessageCell` and `ChatActivity` patterns, not a complete port of every Telegram message type.

The dialog list also supports selecting multiple chats and applying local batch actions for pinning, muting, read state and archiving. The remaining screen-by-screen port scope is tracked in [TELEGRAM_UI_PORT.md](./TELEGRAM_UI_PORT.md).


## Dialog list and folders

The dialog list now supports personal/group/unread/archive filters, search by title, username, last message and draft, pinned-first ordering, mute indicators, unread badges, latest-message previews, and per-chat actions for pinning, muting, read state and archiving. Drafts and these dialog preferences are stored locally per account in the current browser; they do not sync across devices. The remote conversation list fetches the latest message for all visible conversations in one server-side batch query.


## Group chats

- Create groups with a name, description, optional avatar and accepted friends.
- Owners can edit group details, appoint admins, remove members, transfer ownership and delete groups. Admins can add accepted friends, remove regular members, edit group details and issue invitation links.
- Invitation links contain high-entropy random tokens, are stored as hashes in a non-exposed schema, expire after seven days by default and are rotated when a new link is created. Joining requires a WinGram session; groups are limited to 100 members.
- Group membership, role checks, invitation redemption and avatar uploads are authorized server-side. Group avatars are public images; do not upload private or sensitive images.
- Group conversations and messages are stored in Supabase and shared across signed-in devices.
