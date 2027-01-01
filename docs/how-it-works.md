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
| `Sash/Station.swift` | The layout picker at the top of the screen, and the light that shows where a window will land |
| `Sash/Map.swift` | The map of every window, where setups are saved too |
| `Sash/Setups.swift` | Saves setups and opens them again |
| `Sash/Board.swift` | The menu-bar board |
| `Sash/FeedbackView.swift` | The feedback window. It posts to our website, which passes messages to Discord, see [feedback.md](feedback.md) |
| `Sash/SettingsView.swift` | The Settings window |
| `Sash/Brand.swift` | Colours, headings, icons and buttons |
| `Sash/Scenery.swift` | The painted sky, the cabins and the preview in Settings |
| `Sash/GlyphData.swift` | Icon shapes, made by `scripts/glyphs.py` from the website's |
| `Sash/ConfigStore.swift` | Reads, writes and watches the settings file |
| `Sash/ControlServer.swift` | Answers `sashctl` |

## What happens when you press a key

1. macOS matches the hot key and tells Sash. Links, `sashctl` and the board join here, as the same `Command`.
2. `Engine.run` applies the command to the strip on the active display.
3. The strip works out a slot for every window and where the viewport should rest.
4. A display link steps the springs once per screen refresh and works out each window's frame.
5. Frames that changed go to each app's `AppProxy`. A sleeping display link takes up to two refreshes to wake, so the first two steps do not wait for it.
6. When everything is at rest, the display link pauses. That is why Sash uses no CPU when idle.

## Who gets the keyboard, and when

Some apps freeze for a moment when they get the keyboard. If that happens during a slide, their window stops halfway. So Sash measures how long each app keeps it waiting around a change of focus. Apps that keep answering get the keyboard first, and the row waits for that, for 50 milliseconds at most. Then all windows leave together. Apps that froze lately, and apps Sash has not measured yet, get it when the row lands. When you hold a key down, the windows you only pass do not get it at all.

[benchmarks.md](benchmarks.md) has the numbers, and `scripts/bench.sh` measures them again.

## Slow apps

Accessibility calls wait for the other app to answer. So each app has its own queue, and a mailbox that keeps only the newest frame for each window. A slow app skips steps. It does not hold up the others.

To keep neighbours together, each step waits for every app to start on the last one, but for 30 milliseconds at most. After that the row moves on, and the slow app follows at its own speed. Nobody waits for an app that is laying out a new size.

Some apps refuse to go below a certain width. Sash remembers that width and gives the column the room it needs.

## Off-screen windows

macOS does not let an app move a window completely off screen. Sash leaves a thin sliver at the edge of the same display, and picks an edge that does not touch another one.

## Displays

Each display has its own row for every Space. When displays are plugged in, unplugged or moved, macOS shuffles windows for a moment. Sash hears about it before it starts, and touches nothing until it is over.

A row whose display is gone joins the desktop macOS moved its windows to. Sash remembers the row, and puts it back when the display returns. Windows you have moved somewhere else since then stay where you put them.

## Locking and sleep

macOS stops listing windows while the screen is locked, which looks like every app closing at once. Sash freezes its strips until the screen is back.

## Files on your Mac

- `~/.config/sash/sash.toml` holds the [settings](configuration.md).
- `~/.config/sash/setups.json` holds the setups you save: the apps, window titles, order, widths and layout.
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
