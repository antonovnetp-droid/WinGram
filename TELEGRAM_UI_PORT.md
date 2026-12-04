# Telegram Android 11.4.2 — full interface port tracker

This file tracks the web adaptation of the user-supplied Telegram Android 11.4.2 (build 5469) source archive. The target is WinGram's existing HTML/CSS/JavaScript application, not a verbatim Android APK build.

## Source inventory inspected

- 22,594 archive entries.
- 1,158 Java UI classes under `TMessagesProj/src/main/java/org/telegram/ui/`.
- 130 screen/activity/fragment entry points under that UI tree.
- The archive contains Android framework-dependent Java, native code, resources, and build configuration. Android classes cannot execute in a browser and must be adapted to web components and browser behavior.

## Porting rules

1. Preserve the WinGram product identity. Do not brand it as Telegram or use Telegram's standard paper-plane logo.
2. Keep the upstream GPL notices and copyright attribution for any source-derived implementation. Each modified derived file must carry a change notice and date.
3. Do not copy release keystores, Firebase configuration, API secrets, signing material, or other build credentials from the archive.
4. Adapt interaction and layout to responsive web behavior. Do not claim a native Android component has been ported merely because its dimensions were approximated.
5. Keep existing WinGram authentication, friends, messaging, Creator Console, demo wallet and demo collectibles behavior intact unless a specific migration requires a documented change.
6. Mark unavailable backend-dependent actions as unavailable; do not make visual controls pretend to work.

## Port phases and acceptance criteria

### Phase 1 — application shell and navigation
- [x] Responsive app shell and main conversation layout retained.
- [x] Android-like action-bar and dialog-row proportions introduced.
- [x] Navigation drawer proportions and action icon treatment introduced.
- [x] About/license/source attribution panel added.
- [ ] Match drawer profile header, account switching, search, folder tabs, archive and floating action button behavior against source.

### Phase 2 — dialogs list and conversation
- [x] Dialog row states: pinned, muted, unread, draft, verified, group/channel labels.
- [x] Search across chat names, usernames, latest message and local drafts.
- [x] Personal/group/unread/archive filters, local archive and pin/mute/read actions, empty states.
- [x] Dialog context menu via action button/right-click, bulk selection mode and bulk pin/mute/archive/read actions.
- [x] Unread and archive folder counters; local drafts restored when reopening a conversation.
- [x] Multi-select mode with select-visible and bulk pin/mute/read/archive actions (browser-local).
- [ ] Typing, online, delivery/read state and server-synced folders.
- [x] Conversation day separators, grouped bubbles, timestamps, edited/deleted labels and existing reaction controls.
- [x] Message context actions for copy, reactions, and own-message edit/delete.
- [x] Image, video, audio and document attachment presentation; image lightbox.
- [ ] Voice-note waveform, sticker, GIF, location, poll, contact and link-preview cells.
- [ ] Context menu, selection mode, message search, jump-to-date and pinned messages.
- [ ] Composer attachment sheet, emoji/sticker/GIF panels, recording affordances and responsive keyboard behavior.

### Phase 3 — profiles, contacts and chat management
- [ ] User profile and editable profile.
- [ ] Contacts list, contact search, invite flow.
- [ ] Group/channel creation, member list, admin and permissions screens.
- [ ] Chat information, shared media tabs, notifications, privacy and auto-delete controls.
- [ ] Saved Messages and archive screens.

### Phase 4 — settings
- [ ] Settings landing page and account/profile header.
- [ ] Edit profile, username, phone/account identity.
- [ ] Notifications and sounds.
- [ ] Privacy and security, blocked users, active sessions, passcode and two-step verification.
- [ ] Data and storage, auto-download, cache controls.
- [ ] Appearance, themes, chat backgrounds, font and language.
- [ ] Devices, folders, accessibility and experimental settings where applicable.

### Phase 5 — extended Telegram UI surfaces
- [ ] Calls and call history.
- [ ] Stories and story viewer/editor.
- [ ] Stickers, emoji, GIFs and reactions.
- [ ] Premium, Stars, gifts and collectible presentation (WinGram demo features remain clearly labeled).
- [ ] Bots, web views, polls, topics, channel statistics and business surfaces where supported.
- [ ] All sheets, dialogs, popups, empty states, loading states, transitions and mobile adaptations.

### Phase 6 — parity and verification
- [ ] Compare reference screens at matched viewport sizes.
- [ ] Verify keyboard, touch, focus, accessibility and responsive behavior.
- [ ] Run browser interaction tests for every implemented route and action.
- [ ] Check that no existing WinGram messaging/auth behavior regressed.
- [ ] Review license notices and source publication before distribution.

## Current status

The shell/navigation, first conversation-cell and dialog-list milestones are implemented, including local multi-select and bulk chat actions. Dialog pin/mute/archive/read state and drafts are stored locally per account on this device; they are not yet synchronized to other devices. The current UI is still not a full Telegram Android interface port and does not claim pixel parity.


## Multi-select dialog management — 2026-12-04

Adapted the dialog-list selection workflow as a browser-native interaction. A chat can enter selection mode from its overflow menu; rows then toggle selection, and a compact action bar supports selecting all currently visible rows plus bulk pin/unpin, mute/unmute, read/unread and archive/restore. Selection is transient; each bulk metadata change is stored in the active account's local browser storage and is not synchronized to the server.
