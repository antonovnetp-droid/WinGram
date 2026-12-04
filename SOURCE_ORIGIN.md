<!-- Modified 2026-12-03: clarified upstream GPL-2.0-or-later terms. -->
# Telegram Android UI port — source map

## Upstream

The supplied archive is the Telegram for Android source release 11.4.2, build 5469. Its root README instructs application developers to obtain their own API ID, not use the Telegram name or standard logo as their app identity, study the security guidelines, and publish their own code to comply with the applicable licenses.

## Components used as the port reference

| Android source | WinGram web adaptation |
| --- | --- |
| `LaunchActivity.java` | Main app shell and top-level navigation lifecycle |
| `DialogsActivity.java` | Chat list, search/filter navigation and dialog-list behavior |
| `DialogCell.java` | Chat-list row proportions, avatar/text hierarchy and unread/time alignment |
| `DrawerProfileCell.java` | Account header structure in the navigation drawer |
| `DrawerActionCell.java` | Drawer action row structure and icon/label alignment |
| `ChatActivity.java` | Conversation screen structure and composer placement |
| `ChatMessageCell.java` | Message bubble hierarchy and metadata alignment |
| `ActionBar.java` | 56 dp top action-bar rhythm and action-button sizing |
| `ProfileActivity.java` | Profile and chat-information screen reference |

The web implementation is an adaptation, not a native Android build. Android Java classes depend on Android framework APIs and cannot be dropped into this HTML/CSS/JavaScript application unchanged.

## Current milestone

Implemented in this milestone:
- Android-like 56 px app action bars and 48 px action targets.
- 74 px desktop dialog-row rhythm with 54 px avatars, and a compact mobile row adaptation.
- Navigation drawer sizing and account-header hierarchy.
- WinGram About panel with upstream attribution, license access, and unofficial-app notice.
- GPL v2 license and source-origin notices in the repository.

Not yet ported: all remaining native screens, transitions, contextual sheets, full message-cell variants, media viewers, profile subpages, settings subpages, story interfaces, calls, and Android-specific animations. This file tracks the port incrementally; it does not claim full pixel parity.

## Change record

- 2026-12-03: added the first Android 11.4.2 web-port milestone. Modified files carry dated notices in their headers.


## Conversation-cell adaptation — 2026-12-03

The first message-cell pass adapts the message bubble grouping, incoming/outgoing bubble geometry, timestamps, media attachments, reactions, and contextual actions from `TMessagesProj/src/main/java/org/telegram/ui/Cells/ChatMessageCell.java`. It also uses conversation structure from `TMessagesProj/src/main/java/org/telegram/ui/ChatActivity.java`.

Implemented in the browser:
- Date separators and sender/time-based bubble grouping.
- Incoming/outgoing bubble surfaces and metadata.
- Image preview/lightbox, video and audio players, and document cards using the existing signed attachment URLs.
- Message context actions for copying text, reactions, and editing/deleting own remote messages.

This is a web adaptation of selected behaviors, not a line-for-line Java port. Voice waveform, stickers, GIF, location, poll, contact, reply/forward and other specialized cells remain unimplemented.


## Dialog-list adaptation — 2026-12-04

The dialog-list pass adapts row hierarchy and states from `TMessagesProj/src/main/java/org/telegram/ui/Cells/DialogCell.java` and list/filter behavior from `TMessagesProj/src/main/java/org/telegram/ui/DialogsActivity.java`.

Implemented:
- Search by conversation title, username, latest message text and local draft.
- Personal, group, unread and archive filters.
- Pinned-first sorting, mute indicator, unread count, draft preview, group/channel type labels and verified username.
- Per-chat actions to pin/unpin, mute/unmute, mark read/unread and archive/restore.
- Latest message preview in remote conversations.

Pin, mute, archive, manual unread and draft metadata are stored per account in local browser storage; they are not server-synchronized. Typing/online presence and true server-side read receipts are not represented.


## Multi-select dialog management — 2026-12-04

The dialog-selection pass extends the web adaptation of `DialogsActivity.java` and `DialogCell.java` with row selection and batch actions. It is implemented with accessible browser buttons and local account-scoped dialog metadata; it is not a verbatim Android Java port and is not server-synchronized.
