"""A second display that only exists while this runs. Run with: CHECKS=Tests/Live/displays.py scripts/live-test.sh"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live import *

T = os.environ["WORK"]
subprocess.run(["clang", "-fobjc-arc", "-framework", "Cocoa", "-framework", "CoreGraphics", "-o", T + "/display", os.path.dirname(os.path.abspath(__file__)) + "/Display.m"], check=True)
second = subprocess.Popen([T + "/display"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
def screen(*a):
    second.stdin.write(" ".join(a) + "\n"); second.stdin.flush(); r = second.stdout.readline().split(); time.sleep(1.6); settle(0.3, 3); return tuple(map(float, r))
def rows(): return [s for s in state()["strips"] if s["visible"]]
def on(box): return [[w["title"] for w in c["windows"]] for s in rows() for c in s["columns"] if s["columns"] and inside(c["windows"][0], box)]
def inside(w, b): f = w["frame"]; x, y = f["x"] + f["width"] / 2, f["y"] + f["height"] / 2; return b[0] <= x < b[0] + b[2] and b[1] <= y < b[1] + b[3]
def where(t, box): r = real().get(window(t)["id"]); return r and box[0] - 2 <= r[0] and r[0] + r[2] <= box[0] + box[2] + 2 and box[1] - 2 <= r[1] and r[1] + r[3] <= box[1] + box[3] + 2
def fits(name):
    off = []
    for _ in range(20):
        r = real(); off = [(w["title"], r.get(w["id"]), w["frame"]) for s in rows() for c in s["columns"] for w in c["windows"] if w["visible"] and (w["id"] not in r or any(abs(p - q) > 3 for p, q in zip(r[w["id"]], (w["frame"]["x"], w["frame"]["y"], w["frame"]["width"], w["frame"]["height"]))))]
        if not off: break
        time.sleep(0.1)
    check(name + ": real windows match", not off, off)
try:
    for t in ("A1", "A2", "B1"): send(t[0], f"key {t}"); do("width", "0.333")
    do("focus", "first"); start = titles(); a, b, c = [x[0] for x in start]
    box = screen("on"); print("     second display at", *box)
    check("plugging in moves nothing", titles() == start, (start, titles())); fits("plugged in")
    do("focus", "first"); do("display", "next", wait=0.8)
    check("a window is sent to it", where(a, box), (real().get(window(a)["id"]), box)); check("and keeps focus", window(a)["focused"]); fits("sent")
    do("focus", "display", wait=0.5); check("focus goes back to the first", not window(a)["focused"] and any(window(t)["focused"] for t in (b, c))); do("focus", "display", wait=0.5); check("and over again", window(a)["focused"])
    do("focus", "display", wait=0.4); f = window(b)["frame"]; g = window(a)["frame"]
    carry(b, g["x"] + g["width"] / 2, g["y"] + g["height"] / 2); check("dragging across shares a place as tabs", where(b, box) and any(sorted(x) == sorted([a, b]) for x in on(box)), on(box)); fits("dragged across")
    send(b[0], f"key {b}"); do("unstack", wait=0.5); fits("two columns there"); there = on(box); check("two columns on the second display", len(there) == 2, there)
    do("layout", "2", wait=0.5); check("a layout only changes its own display", sum(s["layout"] == "2" for s in rows()) == 1, [s["layout"] for s in rows()]); fits("layout there"); do("layout", "strip", wait=0.4)
    widths = {w["title"]: x["ratio"] for s in rows() for x in s["columns"] for w in x["windows"]}

    screen("off"); r = strip()
    check("unplugging loses no window", sorted(w["title"] for s in state()["strips"] for c in s["columns"] for w in c["windows"]) == sorted(sum(start, [])), state()["strips"]); fits("unplugged")
    box = screen("on"); check("plugging in again brings its row back in order", on(box) == there, (there, on(box))); fits("plugged in again")
    check("with the same widths", {w["title"]: x["ratio"] for s in rows() for x in s["columns"] for w in x["windows"]} == widths)
    for name, place in (("above", ("0", "-1080")), ("on the left", ("-1920", "0")), ("lower right", ("1440", "400"))):
        box = screen("place", *place); check(f"{name}: rows stay with their display", on(box) == there, (there, on(box), box)); fits(name)

    send(a[0], f"key {a}"); do("float", wait=0.4); do("display", "next", wait=0.8); r = real()[next(w["id"] for w in state()["floating"] if w["title"] == a)]
    check("a floating window is sent too", not (box[0] <= r[0] < box[0] + box[2]), (r, box)); do("float", wait=0.5)
    rowsNow = ctl("setup", "save", "Both"); do("focus", "display"); do("display", "next", wait=0.8); do("setup", "Both", wait=1.5)
    check("a setup puts windows back on both displays", rowsNow == "" and len(on(box)) == 1, on(box)); fits("setup on both")
    do("tuck", wait=0.6); check("tuck away clears one display only", sum(s["aside"] for s in rows()) == 1); do("tuck", wait=0.5)
finally:
    second.stdin.close(); second.wait(5)
finish()
