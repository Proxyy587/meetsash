# How Sash works

A short map for contributors.

## The idea

Each display and Space has one strip: a row of columns, wider than the screen. A column holds one window, or a stack. The screen is a viewport over the strip. Moving focus changes how far the strip has scrolled, not how wide the columns are.

## Two halves

**`Sources/SashCore` is the model.** It holds strips, columns, widths, layouts, commands and settings. It knows nothing about real windows and imports no Mac frameworks beyond Foundation, so the unit tests run quickly and without permissions.

**`Sources/Sash` is the app.** It watches real windows and keeps them in line with the model.

`Sources/sashctl` is a small tool that talks to the running app.

| File | Job |
| --- | --- |
| `SashCore/Strip.swift` | The layout model |
| `SashCore/Command.swift` | Every action, its words and its shortcuts |
| `SashCore/Config.swift` | The settings file and its defaults |
| `SashCore/Geometry.swift` | Rectangles and the animation spring |
| `Sash/Engine.swift` | Matches real windows to the model, and animates |
| `Sash/AppProxy.swift` | Talks to one app through Accessibility |
| `Sash/AX.swift` | Accessibility helpers and the private macOS calls |
| `Sash/Keyboard.swift` | System hot keys and keyboard layouts |
| `Sash/Gestures.swift` | ⌥ scrolling and finger swipes |
| `Sash/Overlays.swift` | Focus border, dimming, mini-map and tab bars |
| `Sash/Board.swift` | The menu-bar board |
| `Sash/SettingsView.swift` | The Settings window |
| `Sash/ConfigStore.swift` | Reads, writes and watches the settings file |
| `Sash/ControlServer.swift` | Answers `sashctl` |

## What happens when you press a key

1. macOS matches the hot key and tells Sash. Links, `sashctl` and the board join here, as the same `Command`.
2. `Engine.run` applies the command to the strip on the active display.
3. The strip works out a slot for every window and where the viewport should rest.
4. A display link steps the springs once per screen refresh and works out each window's frame.
5. Frames that changed go to each app's `AppProxy`.
6. When everything is at rest, the display link pauses. That is why Sash uses no CPU when idle.

## Slow apps

Accessibility calls wait for the other app to answer. So each app has its own queue, and a mailbox that keeps only the newest frame for each window. A slow app skips steps. It does not hold up the others.

Some apps refuse to go below a certain width. Sash remembers that width and gives the column the room it needs.

## Off-screen windows

macOS does not let an app move a window completely off screen. Sash leaves a thin sliver at the edge of the same display, and picks an edge that does not touch another one.

## Locking and sleep

macOS stops listing windows while the screen is locked, which looks like every app closing at once. Sash freezes its strips until the screen is back.

## Files on your Mac

- `~/.config/sash/sash.toml` holds the [settings](configuration.md).
- `~/Library/Application Support/Sash/session.json` holds column order, widths and original window frames, for restarts and crashes. It has no window titles.
- `~/Library/Application Support/Sash/control.sock` is the socket for `sashctl`. Only your user account can open it.

## For development

| Variable | Use |
| --- | --- |
| `SASH_ONLY` | A comma-separated list of bundle IDs. Sash leaves all other apps alone. |
| `SASH_CONFIG_DIR` | A different folder for `sash.toml` |
| `SASH_STATE_DIR` | A different folder for the session file and socket |

`scripts/live-test.sh` uses all three to test real windows from two throwaway apps without touching yours.

## Private calls

Like other Mac window managers, Sash uses a few private macOS calls to identify windows and Spaces and to focus one window. They work with System Integrity Protection on. The window-server ones are looked up while Sash runs, so a missing one does not stop the app from opening. Please avoid adding more unless there is no public way.
