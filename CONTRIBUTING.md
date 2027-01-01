# Contributing to Sash

Thank you for helping. Small fixes, bug reports and test results are all useful.

## Most wanted

Nobody has tried Sash on these yet:

- Intel Macs
- A second display
- Three- and four-finger trackpad swipes

If you can, open an issue and say what worked and what did not.

## Reporting a bug

[Open an issue](https://github.com/Proxyy587/meetsash/issues/new/choose) and fill in the form. The most useful things are your macOS version, the app whose window misbehaved, and the steps to see it again.

Window titles can be private. Check screenshots and `sashctl list` output before you post them.

For a security problem, follow [SECURITY.md](SECURITY.md) instead.

## Changing code

You need macOS 14 or later and the Command Line Tools with Swift 6 or later. Xcode is optional.

1. Fork the repository and make a branch.
2. Read [how Sash works](docs/how-it-works.md). It is short.
3. Make your change.
4. Run `scripts/test.sh`.
5. If you changed how windows move, run `scripts/live-test.sh` too.
6. Open a pull request. Say what changed and how you tested it.

For anything large, open an issue first so we can agree on the shape before you spend time on it.

### The live test

`scripts/live-test.sh` opens two small throwaway apps and checks where macOS really puts their windows. It ignores your own windows, but it does take over the screen for a while. Your terminal needs Accessibility permission, and the screen must be unlocked. It does not run in GitHub Actions, because the permission cannot be granted there.

Two more sets of checks run the same way:

- `CHECKS=Tests/Live/hands.py scripts/live-test.sh` drags windows and tries the layouts at the top, the map, setups and tuck away. It starts a closed app too.
- `CHECKS=Tests/Live/displays.py scripts/live-test.sh` adds a virtual second display for a minute. Your screen may flicker when it comes and goes.

`CHECKS=Tests/Live/gone.py scripts/live-test.sh` hides and closes windows of an app that stays open.

`CHECKS=Tests/Live/pace.py scripts/live-test.sh` measures how smoothly windows move beside an app that is pretending to be busy. Run it before and after a change to compare.

### Trying your build

```sh
scripts/package.sh --quick
open build/Sash.app
```

Quit any installed copy first. macOS ties the Accessibility permission to the exact build, so after each rebuild remove Sash from the Accessibility list and add it again.

## Style

- Put layout logic in `SashCore` with a test. Keep Mac code in `Sash`.
- Add no dependencies.
- Sash goes online only to send feedback, when someone presses Send. Please keep it that way.
- Never wait on another app from the main thread.
- Write comments for the reason, not the action.
- In text people see, use short, plain sentences.
- If you add a setting or a shortcut, update `docs/`.

## Licence

Sash uses the [Sash License](LICENSE). It lets you keep a fork to prepare a pull request.

You keep the copyright to what you send. By sending it, you say that it is your own work, and you allow Abhijit Bhattacharjee to use, change and publish it as part of Sash, under the Sash License or any other terms, for free and for good.

Please also follow the [code of conduct](CODE_OF_CONDUCT.md).
