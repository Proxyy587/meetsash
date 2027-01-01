"""A window can go away while its app stays open: hidden by the app, or closed. Either way its place in the row must go too."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live import *

def names(): return sorted(t for c in titles() for t in c)

for way in ("hide", "close"):
    # First a window that leaves others of the same app behind, then the last one its app has.
    while len([n for n in names() if n[0] == "A"]) < 2: send("A", "open 560 420")
    for left in (1, 0):
        gone = [n for n in names() if n[0] == "A"][-1]
        rest = [n for n in names() if n != gone]
        send("A", f"{way} {gone}"); settle(0.6)
        check(f"{way}: {gone} leaves the row, {left} left in its app", names() == rest, titles())
        check(f"{way}: no empty place stays behind", all(titles()), titles())
        matches(f"{way} {gone}")
finish()
