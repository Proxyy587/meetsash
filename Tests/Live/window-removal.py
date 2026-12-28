"""Exercise window removal while the owning app keeps running."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live import check, do, finish, focus, matches, send, settle, titles


def remove_window(title, operation):
    before = titles()
    check(f"{title} starts in its own column", [title] in before, before)
    send("A", f"{operation} {title}")
    settle(0.6)
    after = titles()
    check(f"{operation} {title} removes only its column", after == [c for c in before if c != [title]], after)
    matches(f"{operation} {title}")


check("three fixture windows", sorted(sum(titles(), [])) == ["A1", "A2", "B1"], titles())
remove_window("A2", "out")
send("A", "open 620 440")
remove_window("A3", "close")
do("jump", str(titles().index(["A1"]) + 1), wait=0.5)
check("last window is focused before withdrawal", focus() == "A1", focus())
remove_window("A1", "out")
check("only the other app remains tiled after withdrawal", titles() == [["B1"]], titles())
send("A", "open 620 440")
remove_window("A4", "close")
check("only the other app remains tiled after closing", titles() == [["B1"]], titles())
finish()
