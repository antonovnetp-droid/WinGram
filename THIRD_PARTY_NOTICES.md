<!-- Modified 2026-12-03: clarified upstream GPL-2.0-or-later terms. -->
# Third-party notices

## Telegram for Android

This project adapts selected interface structures and interaction patterns from the official Telegram for Android source release **11.4.2 (build 5469)** supplied by the project maintainer.

- Upstream source: https://github.com/DrKLO/Telegram
- Upstream project: Telegram for Android
- Copyright notice present in the referenced UI classes: Nikolai Kudashov, 2013–2018; other source files retain their respective contributor notices.
- Relevant source components consulted for this web adaptation:
  - `TMessagesProj/src/main/java/org/telegram/ui/LaunchActivity.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/DialogsActivity.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/ChatActivity.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/ProfileActivity.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/Cells/DialogCell.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/Cells/DrawerProfileCell.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/Cells/DrawerActionCell.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/Cells/ChatMessageCell.java`
  - `TMessagesProj/src/main/java/org/telegram/ui/ActionBar/ActionBar.java`
- Upstream license: GNU General Public License, version 2 or later (GPL-2.0-or-later). A copy is provided in [LICENSE](./LICENSE).
- WinGram modifications: adapted for a browser-based messenger and changed to WinGram branding and web interaction model. Modification date for this milestone: 2026-12-03.

WinGram is unofficial and is not affiliated with, endorsed by, or sponsored by Telegram. The Telegram name and standard Telegram logo are not used as WinGram branding.

## Other dependencies

The web app optionally loads Supabase JS v2 from jsDelivr. Supabase JS is a separate dependency and remains under its own license; consult the package's upstream license for the version served.


## Additional adapted component

- `TMessagesProj/src/main/java/org/telegram/ui/Cells/ChatMessageCell.java` — conversation message-cell geometry, grouping, media presentation, and contextual interaction patterns.
- `TMessagesProj/src/main/java/org/telegram/ui/ChatActivity.java` — conversation-screen structure and message timeline behavior.

The browser adaptation was modified on 2026-12-03. It is not a verbatim copy of the Android Java implementation.


## Additional adapted dialog-list components

- `TMessagesProj/src/main/java/org/telegram/ui/Cells/DialogCell.java` — dialog row hierarchy, status and unread/time alignment.
- `TMessagesProj/src/main/java/org/telegram/ui/DialogsActivity.java` — dialog-list filtering, search and navigation patterns.

The browser adaptation was modified on 2026-12-04. Pin/mute/archive/read/draft metadata currently persists locally per account and is not server-synchronized.


## Additional adapted dialog-list interaction

- `TMessagesProj/src/main/java/org/telegram/ui/DialogsActivity.java` — multi-dialog selection and batch-action interaction patterns.
- `TMessagesProj/src/main/java/org/telegram/ui/Cells/DialogCell.java` — selected-row state presentation.

WinGram's browser adaptation was modified on 2026-12-04. Selection state is transient and batch metadata persists locally per account.
