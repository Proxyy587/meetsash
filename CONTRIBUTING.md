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

### Trying your build

```sh
scripts/package.sh --quick
open build/Sash.app
```

Quit any installed copy first. macOS ties the Accessibility permission to the exact build, so after each rebuild remove Sash from the Accessibility list and add it again.

## Style

- Put layout logic in `SashCore` with a test. Keep Mac code in `Sash`.
- Add no dependencies.
- Sash makes no network connections. Please keep it that way.
- Never wait on another app from the main thread.
- Write comments for the reason, not the action.
- In text people see, use short, plain sentences.
- If you add a setting or a shortcut, update `docs/`.

## Licence

By contributing, you agree that your work is released under the [MIT licence](LICENSE).

Please also follow the [code of conduct](CODE_OF_CONDUCT.md).
