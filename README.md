# WinGram

WinGram is an independent web-messaging project. It is not an official Telegram project and is not affiliated with Telegram.

## Current prototype

The repository now contains a small, dependency-free browser prototype:

- Responsive desktop and mobile chat layout
- Chat list with search and All / Unread / Groups filters
- Sample conversations and local chat creation
- Sending messages inside the current browser
- Local demo persistence through browser storage
- Basic installable-web-app manifest

### Run

Open `index.html` in a modern browser, or serve this folder with any static HTTP server. No build step is required for this prototype.

### Important limitations

This is a **front-end preview**, not a production messenger. Messages are stored only in the current browser and are not delivered to other people or synchronized between devices. There is no real account system, phone-number verification, shared database, file upload, voice/video calling, push notification service, or admin backend. The call and attachment controls currently explain that those services are not connected.

Do not enter real passwords, verification codes, or private information into this demo.

## Planned upstream evaluation

The planned web-client reference is [Telegram Web K](https://github.com/TelegramOrg/Telegram-web-k). Its source has **not** been imported into this repository. Any future reuse or modification must retain required notices and comply with the upstream project's GNU GPL v3 license.

WinGram branding does not imply endorsement by or affiliation with Telegram.


## Backend foundation

A Supabase backend schema and browser adapter are included:
- `supabase/schema.sql` — profiles, conversations, members, messages and row-level security.
- `backend.js` — email/password auth, profiles, user lookup, conversations, messages and realtime subscription adapter.
- `backend-config.example.js` — public client configuration template.
- [Backend setup guide](./BACKEND_SETUP.md).

The adapter remains inactive until a real Supabase project is configured. The existing chat UI is still a local demo and is not yet wired to these backend methods.
