# Shortcuts

Sash comes with four shortcut styles. Pick one in **Settings > Shortcuts**, or set `style` in the [settings file](configuration.md#shortcuts).

| Style | Setting | Main keys |
| --- | --- | --- |
| Arrows (default) | `arrows` | ⌃⌥ with the arrow keys |
| Vim | `vim` | ⌃⌥ with H J K L |
| Option | `option` | ⌥ alone |
| Command-Option | `command-option` | ⌥⌘ |

⌃ is Control, ⌥ is Option, ⇧ is Shift and ⌘ is Command.

Shortcuts work only while Sash is managing windows. Turn Sash off and every key goes back to your apps.

The Option style takes over ⌥ with the arrow keys, which normally jump by word. It also takes over the ⌥ combinations that type special characters.

## Focus

| Action | Arrows | Vim | Option | Command-Option | ID |
| --- | --- | --- | --- | --- | --- |
| Focus previous column | ⌃⌥ ← | ⌃⌥ H | ⌥ ← | ⌥⌘ ← | `focus-left` |
| Focus next column | ⌃⌥ → | ⌃⌥ L | ⌥ → | ⌥⌘ → | `focus-right` |
| Focus up in a stack | ⌃⌥ ↑ | ⌃⌥ K | ⌥ ↑ | ⌥⌘ ↑ | `focus-up` |
| Focus down in a stack | ⌃⌥ ↓ | ⌃⌥ J | ⌥ ↓ | ⌥⌘ ↓ | `focus-down` |
| Focus first column | ⌃⌥ [ | ⌃⌥ [ | ⌥ [ | ⌥⌘ [ | `focus-first` |
| Focus last column | ⌃⌥ ] | ⌃⌥ ] | ⌥ ] | ⌥⌘ ] | `focus-last` |
| Go to the next display | ⌃⌥ G | ⌃⌥ G | ⌥ G | ⌥⌘ G | `focus-display` |
| Open the map | ⌃⌥ M | ⌃⌥ M | ⌥ M | ⌥⌘ M | `map` |
| Focus column 1 | ⌃⌥ 1 | ⌃⌥ 1 | ⌥ 1 | ⌥⌘ 1 | `jump-1` |
| Focus column 2 | ⌃⌥ 2 | ⌃⌥ 2 | ⌥ 2 | ⌥⌘ 2 | `jump-2` |
| Focus column 3 | ⌃⌥ 3 | ⌃⌥ 3 | ⌥ 3 | ⌥⌘ 3 | `jump-3` |
| Focus column 4 | ⌃⌥ 4 | ⌃⌥ 4 | ⌥ 4 | ⌥⌘ 4 | `jump-4` |
| Focus column 5 | ⌃⌥ 5 | ⌃⌥ 5 | ⌥ 5 | ⌥⌘ 5 | `jump-5` |
| Focus column 6 | ⌃⌥ 6 | ⌃⌥ 6 | ⌥ 6 | ⌥⌘ 6 | `jump-6` |
| Focus column 7 | ⌃⌥ 7 | ⌃⌥ 7 | ⌥ 7 | ⌥⌘ 7 | `jump-7` |
| Focus column 8 | ⌃⌥ 8 | ⌃⌥ 8 | ⌥ 8 | ⌥⌘ 8 | `jump-8` |
| Focus column 9 | ⌃⌥ 9 | ⌃⌥ 9 | ⌥ 9 | ⌥⌘ 9 | `jump-9` |

## Arrange

| Action | Arrows | Vim | Option | Command-Option | ID |
| --- | --- | --- | --- | --- | --- |
| Move column left | ⌃⌥⇧ ← | ⌃⌥⇧ H | ⌥⇧ ← | ⌥⇧⌘ ← | `move-left` |
| Move column right | ⌃⌥⇧ → | ⌃⌥⇧ L | ⌥⇧ → | ⌥⇧⌘ → | `move-right` |
| Move up in a stack | ⌃⌥⇧ ↑ | ⌃⌥⇧ K | ⌥⇧ ↑ | ⌥⇧⌘ ↑ | `move-up` |
| Move down in a stack | ⌃⌥⇧ ↓ | ⌃⌥⇧ J | ⌥⇧ ↓ | ⌥⇧⌘ ↓ | `move-down` |
| Stack into the column on the left | ⌃⌥ S | ⌃⌥ S | ⌥ S | ⌥⌘ S | `stack` |
| Unstack | ⌃⌥⇧ S | ⌃⌥⇧ S | ⌥⇧ S | ⌥⇧⌘ S | `unstack` |
| Turn a stack into tabs | ⌃⌥ T | ⌃⌥ T | ⌥ T | ⌥⌘ T | `tabs` |
| Even out a stack | ⌃⌥ 0 | ⌃⌥ 0 | ⌥ 0 | ⌥⌘ 0 | `equalize` |
| Centre the column | ⌃⌥ C | ⌃⌥ C | ⌥ C | ⌥⌘ C | `center` |
| Float or return a window | ⌃⌥ Space | ⌃⌥ Space | ⌥ Space | ⌥⌘ Space | `float` |
| Bring floating windows forward | ⌃⌥ ' | ⌃⌥ ' | ⌥ ' | ⌥⌘ ' | `raise-floating` |
| Send to the next display | ⌃⌥ N | ⌃⌥ N | ⌥ N | ⌥⌘ N | `next-display` |
| Slide everything aside, and back | ⌃⌥ D | ⌃⌥ D | ⌥ D | ⌥⌘ D | `tuck` |

## Width

| Action | Arrows | Vim | Option | Command-Option | ID |
| --- | --- | --- | --- | --- | --- |
| Next width | ⌃⌥ R | ⌃⌥ R | ⌥ R | ⌥⌘ R | `cycle-width` |
| Previous width | ⌃⌥⇧ R | ⌃⌥⇧ R | ⌥⇧ R | ⌥⇧⌘ R | `cycle-width-back` |
| Full width, and back | ⌃⌥ F | ⌃⌥ F | ⌥ F | ⌥⌘ F | `full-width` |
| Match all columns to this width | ⌃⌥ B | ⌃⌥ B | ⌥ B | ⌥⌘ B | `match-widths` |

## Layouts

| Action | Arrows | Vim | Option | Command-Option | ID |
| --- | --- | --- | --- | --- | --- |
| Two side by side | ⌃⌘ 2 | ⌃⌘ 2 | ⌃⌘ 2 | ⌃⌘ 2 | `layout-2` |
| Three in a row | ⌃⌘ 3 | ⌃⌘ 3 | ⌃⌘ 3 | ⌃⌘ 3 | `layout-3` |
| Stack on the left, one tall | ⌃⌘ ← | ⌃⌘ ← | ⌃⌘ ← | ⌃⌘ ← | `layout-2+1` |
| One tall, stack on the right | ⌃⌘ → | ⌃⌘ → | ⌃⌘ → | ⌃⌘ → | `layout-1+2` |
| Four | ⌃⌘ 4 | ⌃⌘ 4 | ⌃⌘ 4 | ⌃⌘ 4 | `layout-4` |
| Five | ⌃⌘ 5 | ⌃⌘ 5 | ⌃⌘ 5 | ⌃⌘ 5 | `layout-5` |
| Six | ⌃⌘ 6 | ⌃⌘ 6 | ⌃⌘ 6 | ⌃⌘ 6 | `layout-6` |
| Choose a layout for this window | ⌃⌥ Return | ⌃⌥ Return | ⌥ Return | ⌥⌘ Return | `station` |
| Back to the strip | ⌃⌘ \ | ⌃⌘ \ | ⌃⌘ \ | ⌃⌘ \ | `layout-strip` |

While a layout is showing, the focus and move keys work between its windows, and 1 to 9 pick a window in it.

## Setups

| Action | Arrows | Vim | Option | Command-Option | ID |
| --- | --- | --- | --- | --- | --- |
| Open setup 1 | ⌃⌥⇧ 1 | ⌃⌥⇧ 1 | ⌥⇧ 1 | ⌥⇧⌘ 1 | `setup-1` |
| Open setup 2 | ⌃⌥⇧ 2 | ⌃⌥⇧ 2 | ⌥⇧ 2 | ⌥⇧⌘ 2 | `setup-2` |
| Open setup 3 | ⌃⌥⇧ 3 | ⌃⌥⇧ 3 | ⌥⇧ 3 | ⌥⇧⌘ 3 | `setup-3` |
| Open setup 4 | ⌃⌥⇧ 4 | ⌃⌥⇧ 4 | ⌥⇧ 4 | ⌥⇧⌘ 4 | `setup-4` |
| Open setup 5 | ⌃⌥⇧ 5 | ⌃⌥⇧ 5 | ⌥⇧ 5 | ⌥⇧⌘ 5 | `setup-5` |
| Open setup 6 | ⌃⌥⇧ 6 | ⌃⌥⇧ 6 | ⌥⇧ 6 | ⌥⇧⌘ 6 | `setup-6` |
| Open setup 7 | ⌃⌥⇧ 7 | ⌃⌥⇧ 7 | ⌥⇧ 7 | ⌥⇧⌘ 7 | `setup-7` |
| Open setup 8 | ⌃⌥⇧ 8 | ⌃⌥⇧ 8 | ⌥⇧ 8 | ⌥⇧⌘ 8 | `setup-8` |
| Open setup 9 | ⌃⌥⇧ 9 | ⌃⌥⇧ 9 | ⌥⇧ 9 | ⌥⇧⌘ 9 | `setup-9` |

Save a row in the map (⌃⌥ M) with **Save this row**. The numbers follow the order of the setups there. Right-click one to move, replace or delete it.

## Short extras

These are off by default, because they replace word jumps in text and tab switching in browsers. Turn them on in **Settings > Shortcuts**, or set `short_aliases = true`. They work in every style.

| Keys | Action |
| --- | --- |
| ⌥ ← | Focus previous column |
| ⌥ → | Focus next column |
| ⌃ ⇥ | Focus down in a stack |
| ⌃⇧ ⇥ | Focus up in a stack |

## Trackpad and mouse

| Do this | Result |
| --- | --- |
| Hold ⌥ and scroll with two fingers | Slide the strip |
| Hold ⌥ and turn a mouse wheel | Move focus one column at a time |
| Swipe with three or four fingers | Slide the strip. Off by default, and not tested on real hardware yet |
| Drag a title bar sideways | Reorder the column |
| Drop a window on the middle of another | Share its place as tabs |
| Drop it on the lower part of another | Stack it underneath |
| Drag a window to the top of the screen | Choose a layout and a place in it |
| Drag a window onto another display | Move it to that row |
| Drag a window edge | Set the column's width, or a window's height in a stack |

## Make your own

In **Settings > Shortcuts**, choose Record next to an action and press the keys. Press Delete while recording to clear a shortcut, or Esc to cancel. Settings warns you when two actions share a shortcut, or when macOS or another app already uses it.

You can also use the IDs above in the settings file:

```toml
[shortcuts.custom]
cycle-width = "ctrl+alt+w"
"layout-2+1" = "ctrl+cmd+j"
tabs = ""                     # no shortcut
```

[How to write a shortcut](configuration.md#writing-a-shortcut) lists the key names.
