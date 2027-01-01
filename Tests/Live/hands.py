"""Dragging, the station, the map, tuck away and saved setups. Run with: CHECKS=Tests/Live/hands.py scripts/live-test.sh"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live import *

LEFT, RIGHT, DOWN, UP, RETURN, ESC = 123, 124, 125, 126, 36, 53
def middle(t): f = window(t)["frame"]; return f["x"] + f["width"] / 2, f["y"] + f["height"] / 2
def low(t): f = window(t)["frame"]; return f["x"] + f["width"] / 2, f["y"] + f["height"] * 0.85

for t in ("A1", "A2", "B1"): send(t[0], f"key {t}"); do("width", "0.333")
do("focus", "first"); a, b, c = [x[0] for x in titles()]

x = middle(b); carry(a, *x); check("dropping on the middle shares the place as tabs", sorted(titles()[0]) == sorted([a, b]) and strip()["columns"][0]["tabbed"], titles()); matches("tabs by hand")
send(a[0], f"key {a}"); do("unstack"); check("and they come apart", len(titles()) == 3, titles()); matches("apart")
i = titles().index([c]); x = low(c); carry(a, *x); check("dropping low stacks underneath", [c, a] in titles(), titles()); matches("stack by hand")
do("unstack"); matches("unstacked")

# Grabbed while the row still slides, with a single short move.
do("layout", "strip"); do("focus", "first"); ctl("focus", "last"); t = titles()[-1][0]; send(t[0], f"key {t}"); ctl("focus", "west"); ctl("focus", "east")
f = window(t)["frame"]; ctl("test", "mouse", "down", str(f["x"] + 90), str(f["y"] + 12)); ask(f"send {t[0]} nudge {t}"); time.sleep(0.5); drop(f["x"] + 90, f["y"] + 12)
matches("a window grabbed mid-slide goes home")

# The station: up to the top edge, wait, then on to a place on the board.
def spot(g, n):
    r = ctl("test", "spot", g, str(n)).split()
    return tuple(map(float, r)) if len(r) == 2 else None
do("focus", "first"); a = focus(); s = state()
carry(a, *middle(a), (720, 34), let_go=False); time.sleep(0.4)
x = spot("2+1", 2); check("the station opens at the top", x is not None, x)
if x:
    ctl("test", "mouse", "down", str(x[0]), str(x[1])); time.sleep(0.2); drop(*x)
    check("letting go on a layout uses it", strip()["layout"] == "2+1", strip()["layout"])
    f = window(a)["frame"]; check("in the place you chose", f["x"] > 600 and f["height"] > 500, f); matches("station")
    check("and the station is gone", spot("2+1", 2) is None)
    t = strip(); others = [w for c in t["columns"] for w in c["windows"] if w["visible"] and w["title"] != a]
    carry(a, others[0]["frame"]["x"] + 100, others[0]["frame"]["y"] + 100); f2 = window(a)["frame"]
    check("inside a layout two windows trade places", strip()["layout"] == "2+1" and (f2["x"], f2["y"]) == (others[0]["frame"]["x"], others[0]["frame"]["y"]), f2); matches("trade")
do("layout", "strip")

do("focus", "first"); a = focus(); ctl("station"); time.sleep(0.4)
check("the shortcut opens the station", spot("2", 0) is not None)
press(RIGHT, DOWN); press(RETURN); check("keys choose a layout and a place", strip()["layout"] == "3" and spot("2", 0) is None, strip()["layout"]); matches("station by keyboard")
f = window(a)["frame"]; check("the window is in the second place", 300 < f["x"] < 800, f); check("and keeps focus", focus() == a, focus())
ctl("station"); press(ESC); check("Escape changes nothing", strip()["layout"] == "3" and spot("2", 0) is None); do("layout", "strip")

before = real(); order = titles(); do("tuck", wait=0.6)
check("tuck away clears the display", all(r[0] > 1300 or r[0] + r[2] < 140 for r in real().values()), real()); check("the row remembers it is away", strip()["aside"]); matches("tucked")
do("tuck", wait=0.6); check("and everything returns", titles() == order and not strip()["aside"]); matches("untucked")
do("tuck", wait=0.5); do("focus", "east", wait=0.6); check("moving on brings them back too", not strip()["aside"]); matches("back by focus")

# The map. Typing goes to the search field, arrows choose, Return goes there.
do("focus", "first"); f = focus(); ctl("map"); time.sleep(0.4)
press(RIGHT); press(RETURN); check("the map goes to the window you choose", focus() == titles()[1][0], (focus(), titles())); matches("map")
ctl("map"); time.sleep(0.3); press(ESC); n = focus(); ctl("focus", "west"); settle(0.3); check("the map closes with Escape", focus() != n)
t = titles(); ctl("test", "move", str(window(t[0][0])["id"]), "9"); settle(0.4); check("dragging on the map moves a window", titles() == t[1:] + t[:1], (t, titles())); matches("map move")

# Setups: save, take everything apart, open.
do("layout", "strip"); do("focus", "first"); do("width", "0.5"); saved = titles(); ratios = [c["ratio"] for c in strip()["columns"]]
apps = lambda: [[w["app"] for w in c["windows"]] for c in strip()["columns"]]
want = apps()
check("saving a setup", ctl("setup", "save", "Test", "row") == "", ctl("setup", "list")); check("it is listed", "Test row" in ctl("setup", "list"), ctl("setup", "list"))
do("focus", "last"); do("stack"); do("layout", "2"); do("setup", "test", "row", wait=1.2)
check("opening it restores order and widths", apps() == want and [c["ratio"] for c in strip()["columns"]] == ratios and strip()["layout"] == "strip", (want, apps(), ratios, strip())); matches("setup")
send("A", "min A1"); settle(0.8); do("setup", "1", wait=2.5); check("a minimised window comes back for it", apps() == want, (want, apps())); matches("setup again")
ask("send B quit"); settle(1.2, 3); check("closing an app takes its window out of the row", ["SashFixtureb"] not in apps(), apps())
do("setup", "Test", "row"); end = time.time() + 8
while apps() != want and time.time() < end: time.sleep(0.2)
settle(0.5); check("a setup starts a closed app and seats its window", apps() == want and [c["ratio"] for c in strip()["columns"]] == ratios, (want, apps(), strip()["columns"])); matches("setup with a closed app")
check("deleting it", ctl("setup", "delete", "Test", "row") == "" and ctl("setup", "list") == ""); check("a missing one says so", "no such setup" in ctl("setup", "nothing"), ctl("setup", "nothing"))
finish()
