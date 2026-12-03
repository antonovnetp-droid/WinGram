# WinGram

WinGram is an independent, community-style web messaging client project.

## Upstream

The planned web-client base is [Telegram Web K](https://github.com/TelegramOrg/Telegram-web-k), which is a browser application (unlike Telegram Desktop, which is a native C++ application).

**This repository is not an official Telegram project and is not affiliated with Telegram.**

## Current status

This repository is currently the WinGram project workspace. The upstream Telegram Web K source has **not** yet been imported or modified here.

Planned first-stage scope:
- Keep the chat list, conversation view, contacts and search.
- Apply WinGram name and visual identity.
- Remove optional sections only after checking their dependencies.
- Keep Telegram network/account integration clearly separate from any future independent WinGram backend.

## Development

Telegram Web K documents a pnpm-based workflow. Its current upstream README and package manifest should be checked before installing dependencies, because required Node.js and pnpm versions can change.

Upstream development guide: https://github.com/TelegramOrg/Telegram-web-k#developing

## Licensing and notices

Telegram Web K states that its source code is licensed under **GNU GPL v3**. Any imported or modified covered source must retain required copyright and license notices, identify modifications, and comply with GPLv3 when conveyed. See the upstream [LICENSE](https://github.com/TelegramOrg/Telegram-web-k/blob/master/LICENSE).

WinGram branding does not imply endorsement by or affiliation with Telegram.
