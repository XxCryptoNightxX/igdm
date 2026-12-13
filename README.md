# IG:dm Messenger
## Modern desktop version

Use Node.js 22.16 or newer. Run `npm ci`, `npm test`, then `npm start`.
`npm run pack` produces an unpacked desktop application; `npm run dist` creates installers for your current platform.

This version opens Instagram's official messaging website in a sandboxed Electron window. Instagram handles sign-in; no private API or third-party password storage is used. The **Instagram** menu includes an inbox shortcut, a browser fallback, and a confirmed session reset. Use the browser fallback if Instagram rejects embedded sign-in or you need calls, notifications, or external links. Live sign-in and messaging require your own Instagram account.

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
