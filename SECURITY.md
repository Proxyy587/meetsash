# Security

## Reporting a problem

Please do not open a public issue for a security problem. [Report it privately on GitHub](https://github.com/Proxyy587/meetsash/security/advisories/new) instead. Only the maintainers can see it.

Say what you found, how to see it happen, and which version of Sash and macOS you used. This is a free project run in spare time, so replies may take a while. We will tell you when a fix is out, and credit you if you want that.

## Supported versions

Only the latest release gets fixes.

## What Sash can do on your Mac

This may help you decide what counts as a problem.

- Sash has the Accessibility permission. It uses it to read window positions and titles, and to move, resize and focus windows.
- Once a day it asks GitHub for the newest version. It downloads a new one from our releases, and only installs it if it is signed with the same key as the copy you have. You can turn this off.
- It makes one other network connection: when you press Send in the feedback window, it posts that form to [our website](docs/feedback.md), which passes it to our Discord and keeps nothing.
- Shortcuts use system hot keys, so Sash does not see your typing. While ⌥ scrolling is on, it sees scroll events. While finger swipes are on, it also sees trackpad gestures.
- `sashctl` talks to Sash through a socket that only your user account can open. Any program running as you can use it to move windows and read window titles.
- Any app can open a `sash://` link. Links can only run window actions and turn Sash on or off. They cannot read anything back.

## Checking the download

Releases are not notarised by Apple. They are signed with our own key, whose fingerprint is in [`scripts/SIGNING_CERTIFICATE`](scripts/SIGNING_CERTIFICATE). `codesign -d -r- /Applications/Sash.app` shows the one your copy has. GitHub Actions builds them from the tagged source, and the workflow is [in this repository](.github/workflows/release.yml). You can also build Sash yourself with `scripts/package.sh`.
