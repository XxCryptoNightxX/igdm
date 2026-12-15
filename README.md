# IG:dm Messenger
## Local demo

The December 2026 interface refresh adds a searchable inbox with an unread filter, full-screen conversation navigation on phones, light/dark/system appearance, readable date groups, an expanding composer and Ctrl/Command+Enter sending. Chat tools now opens a keyboard-accessible drawer with Overview, Planner, Replies and Backup tabs. Escape closes the drawer and returns focus to its trigger. Text inputs remain at least 16px on phones; the layout follows the visual viewport when a virtual keyboard resizes it and preserves manual zoom. Existing chat backups and locally saved messages remain compatible.

Run `node demo/server.cjs` or `npm start`, then open the printed local URL. This browser demo needs no package installation, Instagram account, API key or network service. Search the sample conversations and send messages locally; they persist in this browser and are never sent to Instagram. Reset sample data from the sidebar.

The refreshed demo includes timestamps, unread counts, simulated incoming replies, quick replies, image attachments, per-conversation drafts, message search, and conversation labels. Open **Chat tools** to search messages, change a label, turn simulated replies on or off, export/import a JSON backup, or reset sample data. All data stays on this device. Export before clearing browser data or switching devices; there is no account or cloud sync.

**Chat tools** also contains a local planner for scheduled demo messages and follow-up reminders, an activity summary, and up to eight editable saved replies. Try the ten-second delay, choose a longer delay, or set a local date and time. Review, cancel or remove plans; mark due reminders complete or open their conversation. Timers run while the demo is open and overdue plans catch up when it reopens. They do not run on a server or send anything to Instagram. Modern browsers coordinate planner processing between tabs using Web Locks; keep one tab open when that browser feature is unavailable. The simulated reply setting, planner and saved replies are included in exported backups and retained when the page reloads.

Attach a PNG, JPEG, WebP or GIF under 700 KB. Backups are limited to 3 MB and 200 messages per conversation; imports validate the format before asking to replace existing chats. Existing text-only demo messages migrate automatically, with unknown dates shown as earlier messages. Mobile controls use at least 16px text and preserve manual zoom; phone keyboard behavior should also be checked on a physical device.

Run `npm test` to check navigation security and the local server. `npm run build` copies the three static demo assets into `demo-dist/`, with no package installation. Use `PORT=0` to choose an available port (PowerShell: `$env:PORT=0`). The server binds only to `127.0.0.1`.

The portfolio publishes these same three static assets without a backend. For desktop packaging, install dependencies with `npm ci`; `npm run start:desktop` opens the local demo in Electron. Live Instagram is optional and explicitly selected with `npm run start:live`.

## Modern desktop version

Use Node.js 22.16 or newer. Run `npm ci`, `npm test`, then `npm run start:desktop`.
`npm run pack` produces an unpacked desktop application; `npm run dist` creates installers for your current platform.

The optional live mode opens Instagram's official messaging website in a sandboxed Electron window. Instagram handles sign-in; no private API or third-party password storage is used. The **Instagram** menu includes an inbox shortcut, a browser fallback, and a confirmed session reset. Use the browser fallback if Instagram rejects embedded sign-in or you need calls, notifications, or external links. Live sign-in and messaging require your own Instagram account.

The files below describe the original application. Its private API, unfollower feature, build scripts, and automatic updater are retained only as historical source and are excluded from the modern desktop package. Download and update this fork's builds manually; the app does not install upstream binaries automatically.

## Original project
Multi-platform Desktop application for INSTAGRAM DMs, built with electron
![Build Status!](https://travis-ci.org/ifedapoolarewaju/igdm.svg?branch=master)

### View Website
[here](http://ifedapoolarewaju.github.io/igdm/)


### Preview

![Start a chat](docs/img/startchat.gif)

![Quote a message](docs/img/quotemessage.gif)

![View unfollowers](docs/img/unfollowers.gif)

### Local Development

To setup this project locally for development purposes please follow the following steps:

1. Ensure you Node.js installed. [See](https://nodejs.org/en/download/)

2. Clone this repo by running the command - `git clone https://github.com/ifedapoolarewaju/igdm.git`

3. Navigate to the directory where the repo is cloned to. (e.g `cd igdm`)

4. Run `npm install` to install all the dependencies.

5. Start the application locally by running `npm start`

That's it! :) Now you can have those pull requests rolling in! :D


## License

[The MIT License](LICENSE).
