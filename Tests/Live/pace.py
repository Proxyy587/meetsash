"""How smoothly windows move beside a busy app. Run with: CHECKS=Tests/Live/pace.py scripts/live-test.sh

Fixture B pretends to be a heavy app. Nothing here fails on its own: compare the numbers of two builds."""
import json, os, socket, subprocess, sys, threading, time
probe = subprocess.Popen([os.environ["PROBE"], "serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
def ask(line):
    probe.stdin.write(line + "\n"); probe.stdin.flush(); out = []
    while (l := probe.stdout.readline().rstrip("\n")) != ".": out.append(l)
    return out
def ctl(*a):
    c = socket.socket(socket.AF_UNIX); c.connect(os.environ["SASH_STATE_DIR"] + "/control.sock"); c.sendall((" ".join(a) + "\n").encode())
    out = b""
    while d := c.recv(65536): out += d
    return out.decode()
def send(tag, words, wait=0.5): ask(f"send {tag} {words}"); time.sleep(wait)
def row(): return next(s for s in json.loads(ctl("list"))["strips"] if s["visible"] and s["columns"])

def apart(places):
    """While the row slides as one, how far neighbours stray from the distance they should keep."""
    ids, at, off = [w["id"] for c in row()["columns"] for w in c["windows"]], {i: places[i][0] for i in places}, []
    for t, i, x, w in sorted((t, i, x, w) for i, tr in places.items() if i in ids for t, x, w in tr[1:]):
        at[i] = (t, x, w)
        shown = [k for k in ids if at[k][1] > 5.5 - at[k][2] and at[k][1] < SCREEN - 5.5]
        for a, b in zip(ids, ids[1:]):
            if a in shown and b in shown: off.append((t, abs(at[b][1] - at[a][1] - at[a][2] - GAP)))
    # Two windows are never read in the same instant, so what counts is a gap still there 5 ms later.
    lasting = [min(d, e) for (t, d), (u, e) in zip(off, off[1:]) if u - t < 40]
    if lasting: print(f"  {'':12} neighbours apart by {sum(lasting) / len(lasting):.1f} px on average, {max(lasting):.0f} px at worst")

def act(name, *steps, together=False):
    """Runs steps of (wait after, words) while the window server is watched, then looks at what each one did."""
    marks = []
    def go():
        time.sleep(0.1)
        for wait, *words in steps: marks.append(time.monotonic() * 1000); ctl(*words); time.sleep(wait)
    t = threading.Thread(target=go); t.start(); lines = ask(f"watch {sum(s[0] for s in steps) + 0.2}"); t.join()
    if together: marks = marks[:1]
    owner = {w["id"]: w["title"][0] for c in row()["columns"] for w in c["windows"]}
    tracks, places = {}, {}
    for l in lines:
        ms, i, x, w = l.split(); tracks.setdefault(int(i), []).append(float(ms)); places.setdefault(int(i), []).append((float(ms), float(x), float(w)))
    if os.environ.get("RAW") == name:
        for i, tr in places.items(): print(i, owner.get(i), [(round(t - marks[0]), x, w) for t, x, w in tr])
    if name in ("steps", "swipes"): apart(places)
    if together:   # windows come and go during a burst, so look at each app as a whole
        tracks = {w: [0] + sorted({t for i, tr in tracks.items() if owner.get(i) == w for t in tr[1:]}) for w in "AB"}
        owner = {"A": "A", "B": "B"}
    for who, app in (("A", "light"), ("B", "heavy")):
        waits, freezes, rates, lands = [], [], [], []
        for begin, end in zip(marks, marks[1:] + [1e12]):
            for i, tr in tracks.items():
                run = [t for t in tr[1:] if begin <= t < end]
                if owner.get(i) != who or len(run) < 4: continue
                waits.append(run[0] - begin); lands.append(run[-1] - begin)
                freezes.append(max(b - a for a, b in zip(run, run[1:]))); rates.append((len(run) - 1) / (run[-1] - run[0]) * 1000)
        mid = lambda v: sorted(v)[len(v) // 2]
        if waits: print(f"  {name:12} {app}  starts after {mid(waits):3.0f} (worst {max(waits):3.0f}) ms   freeze {mid(freezes):3.0f} (worst {max(freezes):3.0f}) ms   {mid(rates):2.0f} moves a second   lands after {mid(lands):4.0f} ms")

for t, w in (("A", "open 700 500"), ("B", "open 800 500"), ("A", "open 700 500")): send(t, w)
ctl("width", "0.5"); ctl("match"); time.sleep(0.8)
SCREEN, GAP = max(w["frame"]["x"] for c in row()["columns"] for w in c["windows"]) + 5, 8
modes = {"light": "0 0 0", "busy": "10 80 200", "very-busy": "28 160 300"}
E, W = ("focus", "east"), ("focus", "west")
for mode in os.environ.get("MODES", "light busy").split():
    print(mode); send("B", "heavy " + modes[mode])
    ctl("focus", "first"); time.sleep(0.9)
    act("steps", *[(0.75, *E)] * 4, *[(0.75, *W)] * 4)
    act("quick right", *[(0.13, *E)] * 4, (0.6, *E), together=True); act("quick left", *[(0.13, *W)] * 4, (0.6, *W), together=True)
    act("swipes", (1.1, "test", "scroll", "40", "-30", "option"), (1.1, "test", "scroll", "40", "30", "option"))
    act("layouts", *[(0.9, "layout", g) for g in ("2", "3", "4", "strip")])
    act("widths", *[(0.8, "width", r) for r in ("0.75", "0.33", "1", "0.5")])
n, avg, worst = ctl("test", "stats").split(); print(f"{n} animation steps in Sash, {avg} ms average, {worst} ms worst")
