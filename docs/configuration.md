# Settings file

Sash keeps its settings in one text file:

```
~/.config/sash/sash.toml
```

Edits apply as soon as you save. The Settings window edits the same file one line at a time, so your comments and order stay put. To open it, go to **Settings > General > Open sash.toml**.

If `XDG_CONFIG_HOME` is set for the app, the file is at `$XDG_CONFIG_HOME/sash/sash.toml`.

## Layout

`[layout]`

| Key | Default | Meaning |
| --- | --- | --- |
| `gap_inner` | `8` | Space between windows, in points. 0 to 64. |
| `gap_outer` | `8` | Space around the edge of the screen, in points. 0 to 64. |
| `sliver_width` | `5` | How much of an off-screen window stays showing, in points. 1 to 40. macOS does not allow zero. |
| `preset_column_widths` | `[0.25, 0.3333, 0.5, 0.6667, 0.75, 1]` | The widths that Next width steps through, as parts of the screen. Each is 0.05 to 1. |
| `default_column_width` | `0` | Width for new windows, 0 to 1. 0 keeps the size each window opened at. |
| `center_focused_column` | `"on-overflow"` | When to centre the focused column. See below. |
| `center_when_fits` | `true` | When every column fits on screen, put the row in the middle instead of on the left. |

`center_focused_column` can be:

- `"never"`: slide only as far as needed to show the column.
- `"on-overflow"`: centre it when it does not fit on screen beside the column you came from.
- `"always"`: keep the focused column in the middle.

## Look

`[look]`

| Key | Default | Meaning |
| --- | --- | --- |
| `animation_ms` | `260` | How long a slide takes, in milliseconds. 0 to 1000. 0 turns motion off. |
| `focus_border` | `true` | Draw a border around the focused window. |
| `border_width` | `3` | Border thickness, in points. 1 to 12. |
| `border_color` | `""` | A hex colour such as `"#4C7DFF"`. Empty follows the system accent colour. |
| `dim_others` | `0` | How much to darken the other windows. 0 to 0.8. 0 is off. |
| `mini_map` | `true` | Show a small picture of the strip while you move along it. |

## Input

`[input]`

| Key | Default | Meaning |
| --- | --- | --- |
| `option_scroll` | `true` | Hold ⌥ and scroll to slide the strip. |
| `finger_swipe` | `0` | Slide the strip with `3` or `4` fingers. 0 is off. Free the matching macOS gesture first. Not tested on real hardware yet. |
| `natural_direction` | `true` | The strip follows your fingers. `false` reverses it. |
| `scroll_speed` | `1` | How far the strip moves for each swipe. 0.2 to 4. |
| `focus_follows_mouse` | `false` | Focus the window under the pointer. It only picks windows that are fully in view. |

## Options

`[options]`

| Key | Default | Meaning |
| --- | --- | --- |
| `start_on_launch` | `true` | Start managing windows when Sash opens. |
| `auto_update` | `true` | Look for a new version on GitHub once a day, and put it in place when Sash quits. |
| `restore_session` | `true` | Remember column order and widths when Sash restarts, for windows that are still open. |
| `disable_native_tabs` | `false` | macOS tabs in one window share a column. Set this to `true` to stop Sash grouping them. |

"Open Sash at login" is a macOS setting, so it is not in this file. Change it in **Settings > General**.

## Shortcuts

`[shortcuts]`

| Key | Default | Meaning |
| --- | --- | --- |
| `style` | `"arrows"` | `"arrows"`, `"vim"`, `"option"` or `"command-option"`. [See what each one uses.](shortcuts.md) |
| `short_aliases` | `false` | Also use ⌥ ← → and ⌃ ⇥. These replace word jumps and browser tab switching. |

`[shortcuts.custom]`

Changes single shortcuts on top of the style. The key is an ID from the [shortcut list](shortcuts.md). An empty value clears the shortcut.

```toml
[shortcuts.custom]
cycle-width = "ctrl+alt+w"
"layout-2+1" = "ctrl+cmd+j"
tabs = ""
```

### Writing a shortcut

Join the parts with `+`, with the key last.

- Modifiers: `ctrl` or `control`, `alt`, `opt` or `option`, `shift`, `cmd` or `command`.
- Named keys: `left`, `right`, `up`, `down`, `space`, `tab`, `return`, `escape`, `delete`, `home`, `end`, `pageup`, `pagedown`, `f1` to `f20`.
- Any other key: the character it types, such as `w`, `7` or `[`.

If Sash cannot read a shortcut, it uses the style's default for that action.

## Apps

`[apps]`

Empty by default. Sets how Sash treats an app, by bundle ID. You can do the same by name in **Settings > Apps**.

```toml
[apps]
"com.apple.TextEdit" = "float"
"com.example.app" = "ignore"
```

| Value | Meaning |
| --- | --- |
| `"manage"` | Always put this app's windows on the strip. |
| `"float"` | Leave its windows floating. |
| `"ignore"` | Act as if the app is not there. |

Without a rule, Sash puts normal resizable windows on the strip and leaves dialogs, panels, fixed-size and very small windows floating.

Some apps have a built-in rule. Yours wins if you add one.

| App | Bundle ID | Built-in rule |
| --- | --- | --- |
| System Settings | `com.apple.systempreferences` | float |
| Calculator | `com.apple.calculator` | float |
| Screen Sharing launcher | `com.apple.ScreenSharing.Launcher` | float |
| Archive Utility | `com.apple.archiveutility` | float |
| Font Book | `com.apple.FontBook` | manage |
| Print Center | `com.apple.print.PrintCenter` | float |
| Photo Booth | `com.apple.PhotoBooth` | float |
| Stickies | `com.apple.Stickies` | float |
| Installer | `com.apple.installer` | float |
| ColorSync Utility | `com.apple.ColorSyncUtility` | float |
| Digital Color Meter | `com.apple.DigitalColorMeter` | float |
| 1Password | `com.1password.1password` | float |

To find an app's bundle ID:

```sh
osascript -e 'id of app "TextEdit"'
```

## If something looks wrong

- **Settings > General** lists any line Sash could not read. Those settings use their defaults.
- Numbers outside the range move to the nearest allowed value. Widths in `preset_column_widths` that are out of range are skipped.
- Sash reads a small part of TOML: sections, strings in double quotes, numbers, `true` and `false`, and lists on one line.
- To start over, quit Sash, delete the file, and open Sash again. It writes a fresh one.
