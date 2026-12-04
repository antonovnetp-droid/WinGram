# WinGram for Windows

The Windows desktop wrapper is packaged with Electron and electron-builder.

## Build locally

Requirements: Windows 10/11, Node.js 22, and npm.

```bash
npm install
npm run desktop:build
```

The installer is written to `release/`.

## GitHub Actions

Open **Actions → Build WinGram Windows EXE → Run workflow**. Download the `WinGram-Windows-x64` artifact after the run succeeds.

## Important

This EXE is a desktop shell around the hosted WinGram web app at
`https://antonovnetp-droid.github.io/WinGram/`. It requires an internet
connection and the hosted site to be available. It is not a self-contained
offline client. The installer is an unsigned development build; Windows may
show a SmartScreen warning until the publisher signs it.
