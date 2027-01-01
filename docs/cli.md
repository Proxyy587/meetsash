# Command line and links

## Install sashctl

Go to **Settings > General** and choose **Install sashctl**. This links the tool inside Sash.app to `~/.local/bin/sashctl`. It needs no administrator password.

If your shell cannot find it, add `~/.local/bin` to your `PATH`:

```sh
export PATH="$HOME/.local/bin:$PATH"
```

Sash must be open for `sashctl` to work.

## Commands

| Command | What it does |
| --- | --- |
| `focus west`, `east`, `north`, `south` | Focus the neighbour in that direction |
| `focus first`, `focus last` | Focus the first or last column |
| `focus display` | Go to the next display that has windows |
| `jump N` | Focus column N, 1 to 99 |
| `move west`, `east`, `north`, `south` | Swap with the neighbour in that direction |
| `width cycle`, `width cycle-back` | Next or previous width |
| `width 0.5` | Set the width, 0.05 to 1 |
| `width full` | Full width, and back |
| `width match` | Match all columns to this width |
| `stack`, `unstack` | Stack into the column on the left, or take the window out |
| `tabs` | Turn a stack into tabs, and back |
| `equalize` | Even out a stack |
| `center` | Centre the column |
| `float` | Float the window, or return it to the strip |
| `raise-floating` | Bring floating windows forward |
| `display next` | Send the window to the next display |
| `layout 2`, `3`, `2+1`, `1+2`, `4`, `5`, `6` | Lay out that many windows at once |
| `layout strip` | Back to the strip |
| `station` | Choose a layout for this window on screen |
| `map` | Open or close the map |
| `tuck` | Slide everything aside, or back |
| `setup NAME`, `setup N` | Open a saved setup by name or number |
| `setup save NAME` | Save the windows on screen. A setup with the same name is replaced |
| `setup delete NAME` | Delete a setup |
| `setup list` | List the setups |
| `start`, `stop`, `toggle` | Turn window management on or off |
| `board` | Open or close the menu-bar board |
| `settings [pane]` | Open Settings, for example `settings shortcuts` |
| `feedback` | Open the feedback window |
| `list` | Print the strips as JSON |
| `status` | Print `on`, `off`, or that Sash is waiting for permission |
| `help` | Print the list of commands |

Some words have a second form. `left`, `right`, `up`, `down`, `next` and `previous` work as directions. `swap` is the same as `move`, and `grid` is the same as `layout`.

The panes are `general`, `layout`, `focus`, `gestures`, `shortcuts`, `setups`, `apps`, `checks` and `about`.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Sash took the command. It may still have had nothing to do, such as focusing past the last column. |
| 1 | Sash replied with an error, for example because it is turned off |
| 64 | Unknown command |
| 69 | Sash is not running |

## Reading the JSON

`sashctl list` prints one object:

| Key | Meaning |
| --- | --- |
| `running` | Whether Sash is managing windows |
| `strips` | One entry per display and Space |
| `floating` | Windows that are off the strip, with `id`, `app` and `title` |

Each strip has:

| Key | Meaning |
| --- | --- |
| `display`, `space` | Which display and Space it belongs to |
| `visible` | Whether it is on screen now |
| `scroll` | How far the strip has slid, in points |
| `layout` | `strip`, or the layout showing, such as `2+1` |
| `aside` | Whether the windows are slid out of the way |
| `columns` | Columns from left to right, each with `ratio`, `tabbed` and `windows` |

Each window has `id`, `app`, `title`, `focused`, `visible` and `frame`. The frame has `x`, `y`, `width` and `height`, measured from the top left of the main display.

The output includes window titles, so check it before you share it.

This prints the title of the focused window on the strip, using [jq](https://jqlang.org):

```sh
sashctl list | jq -r '.strips[].columns[].windows[] | select(.focused) | .title'
```

## Links

The same window actions work as `sash://` links, so Shortcuts, launchers and scripts can use them.

```sh
open "sash://focus?direction=east"
open "sash://width?ratio=0.5"
open "sash://layout?name=2+1"
open "sash://setup?name=Morning"
open "sash://jump?column=3"
open "sash://focus/first"
open "sash://toggle"
```

The command comes first, then its value. Sash reads only the value, so the name before `=` can be anything.

Links cannot run `list`, `status`, `board`, `settings` or `help`.
