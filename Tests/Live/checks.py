import json, os, subprocess, sys, time
CTL, PROBE, WORK = os.environ["CTL"], os.environ["PROBE"], os.environ["WORK"]
fails = 0

import socket
probe = subprocess.Popen([PROBE, "serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
def ask(line):
    probe.stdin.write(line + "\n"); probe.stdin.flush()
    out = []
    while (l := probe.stdout.readline().rstrip("\n")) != ".": out.append(l)
    return out
def ctl(*a):
    """Same protocol as sashctl, without starting a process each time."""
    c = socket.socket(socket.AF_UNIX); c.connect(os.environ["SASH_STATE_DIR"] + "/control.sock"); c.sendall((" ".join(a) + "\n").encode())
    out = b""
    while d := c.recv(65536): out += d
    return out.decode()
def settle(least=0.0, most=2.0):
    """Waits until nothing has moved for three looks in a row."""
    start, last, same = time.time(), None, 0
    while time.time() - start < most:
        now = (ctl("list"), real())
        same = same + 1 if now == last else 0
        if same >= 2 and time.time() - start >= least: return
        last = now; time.sleep(0.015)
def send(tag, words): ask(f"send {tag} {words}"); settle(0.35)
def state(): return json.loads(ctl("list"))
def strip():
    s = [s for s in state()["strips"] if s["visible"] and s["columns"]]
    return s[0] if s else {"columns": [], "layout": "strip"}
def real(all_=False):
    out = {}
    for l in ask("frames"):
        i, x, y, w, h, on = l.split()
        if on == "1" or all_: out[int(i)] = tuple(map(float, (x, y, w, h)))
    return out
def titles(): return [[w["title"] for w in c["windows"]] for c in strip()["columns"]]
def focus(): return next((w["title"] for c in strip()["columns"] for w in c["windows"] if w["focused"]), None)
def width(t): return next(real()[w["id"]][2] for c in strip()["columns"] for w in c["windows"] if w["title"] == t)

def check(name, ok, detail=""):
    global fails
    fails += not ok
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else f"   {detail}   floating={state()['floating'] if os.path.exists(os.environ['SASH_STATE_DIR'] + '/control.sock') else 0}"))

def matches(name):
    """The window server agrees with the layout for every window."""
    off = []
    for _ in range(20):
        r, off = real(), []
        for c in strip()["columns"]:
            for w in c["windows"]:
                f, a = w["frame"], r.get(w["id"])
                want = (f["x"], f["y"], f["width"], f["height"])
                n = 4 if w["visible"] else 1
                if not a or any(abs(p - q) > 3 for p, q in zip(a[:n], want[:n])): off.append((w["title"], w["visible"], a, want))
        if not off: break
        time.sleep(0.08)
    check(name + ": real windows match", not off, off)

def do(*a, wait=0.12):
    r = ctl(*a); settle(wait); return r

check("running", ctl("status").strip() == "on", ctl("status"))
check("three windows, three columns", sorted(sum(titles(), [])) == ["A1", "A2", "B1"] and len(titles()) == 3, titles())
matches("start")

before = {t: width(t) for t in ["A1", "A2", "B1"]}
send("A", "key A1"); send("A", "open 700 500")
t = titles()
check("new window opens beside the focused one", t.index(["A3"]) == t.index(["A1"]) + 1, t)
check("nothing else was resized", all(abs(width(k) - v) < 2 for k, v in before.items()), before)
matches("open")

send("B", "open 800 500"); send("B", "open 900 600"); matches("six windows")
do("focus", "first"); check("focus first", focus() == titles()[0][0], focus()); matches("first")
seen = [focus()]
for _ in range(5): do("focus", "east"); seen.append(focus())
check("focus walks every column", seen == [c[0] for c in titles()], seen); matches("walk")
time.sleep(0.3)
owner = "SashFixture" + focus()[0].lower()
check("macOS focus follows", ask("front") == [owner])

for _ in range(12): ctl("focus", "west")
settle(0.3)
check("a burst of shortcuts lands where it should", focus() == titles()[0][0], (focus(), titles())); matches("burst")

area = None
for r in ("0.25", "0.5", "1"):
    do("width", r)
    area = width(focus()) if r == "1" else area
    matches("width " + r)
do("width", "0.5"); check("half is half", abs(width(focus()) - (area + 8) / 2 + 8) <= 2, width(focus()))
do("width", "full"); check("full width", abs(width(focus()) - area) <= 2); do("width", "full"); check("and back", width(focus()) < area * 0.6)

a = titles(); do("move", "east"); b = titles()
check("move swaps neighbours", b[:2] == a[:2][::-1] and b[2:] == a[2:], (a, b)); matches("move")
do("stack"); check("stack", len(titles()[0]) == 2, titles()); matches("stack")
do("tabs"); matches("tabs"); do("focus", "north"); check("tab switch", focus() == titles()[0][0], focus())
do("tabs"); do("unstack"); check("unstack", all(len(c) == 1 for c in titles()), titles()); matches("unstack")

for g, n in (("2", 2), ("3", 3), ("2+1", 3), ("1+2", 3), ("4", 4), ("5", 5), ("6", 6)):
    do("layout", g)
    vis = [w for c in strip()["columns"] for w in c["windows"] if w["visible"]]
    check(f"layout {g} shows {n}", len(vis) == n, len(vis)); matches("layout " + g)
order = titles(); do("layout", "strip"); check("strip keeps its order", titles() == order); matches("strip")

send("A", "close A3"); check("closing removes the column", ["A3"] not in titles(), titles()); matches("close")
i = titles().index(["A1"]); send("A", "min A1"); settle(0.8); check("minimize leaves the strip", ["A1"] not in titles(), titles())
send("A", "unmin A1"); settle(0.8); check("restore returns to its slot", titles().index(["A1"]) == i, (i, titles())); matches("unminimize")

send("A", "open 900 500 850"); send("A", "key A4"); t = focus(); do("width", "0.25", wait=0.5)
check("a stubborn app keeps its minimum", width(t) >= 849, width(t)); matches("minimum size")
send("A", "nudge " + t); settle(0.6); matches("a window that moves itself is put back")

n = len(titles()); send("A", "panel"); check("panels stay off the strip", len(titles()) == n)
f = focus(); do("float"); check("float leaves the strip", [f] not in titles(), titles()); do("float", wait=0.4); check("and returns", [f] in titles(), titles()); matches("float")

n = len(titles()); send("A", "key A1"); send("A", "tab"); settle(0.4)
check("a native tab shares its column", len(titles()) == n, titles()); matches("native tab")

# By hand: swipes, title-bar drags and edge resizing, with a pretend pointer.
do("focus", "first"); here = focus()
check("scroll tap is live", ctl("test", "scroll", "25", "-40", "option").strip() == "tap on"); settle(0.6)
check("a swipe lands on another column", focus() != here, focus()); matches("swipe")
s0 = strip()["scroll"]; ctl("test", "scroll", "10", "-40", "plain"); settle(0.4); check("plain scrolling is left alone", strip()["scroll"] == s0)
ctl("test", "scroll", "60", "90", "option"); settle(0.8); check("swiping back stops at the start", strip()["scroll"] == 0, strip()["scroll"]); matches("swipe back")

def drag(t, x, *move):
    ctl("test", "mouse", "down", str(x), "60"); send(t[0], " ".join(move)); ctl("test", "mouse", "up", str(x), "60"); settle(0.5)
do("layout", "strip"); do("focus", "first"); t = titles()[0][0]
drag(t, 1400, "place", t, "900"); check("dragging a title bar reorders", titles()[0][0] != t and [t] in titles(), (t, titles())); matches("drag")
do("focus", "first"); t = titles()[0][0]
if t.startswith("A6"): do("focus", "east"); t = focus()
drag(t, 700, "size", t, "777"); check("dragging an edge sets the width", abs(width(t) - 777) <= 1, width(t)); matches("hand resize")

# While the screen is locked macOS hides every window. The strip must not react, then catch up afterwards.
do("focus", "first"); t = titles(); ctl("test", "lock", "on")
send("B", "min B1"); send("B", "open 640 480"); check("locking freezes the strip", titles() == t, (t, titles()))
check("shortcuts wait too", "error" in ctl("focus", "east") or titles() == t)
ctl("test", "lock", "off"); settle(1.2); u = titles()
check("unlocking keeps the order and catches up", [c for c in u if c in t] == [c for c in t if c != ["B1"]] and ["B1"] not in u and len(u) == len(t), (t, u)); matches("unlock")

r = subprocess.run([CTL, "explode"], capture_output=True, text=True); check("bad command is refused", r.returncode == 64 and "unknown" in r.stderr)

# Cost: idle CPU, then a flood of moves.
pid = os.environ["SASH"]
def cpu():
    m, s = subprocess.run(["ps", "-o", "cputime=", "-p", pid], capture_output=True, text=True).stdout.strip().split(":")[-2:]
    return int(m) * 60 + float(s)
time.sleep(1); c0 = cpu(); time.sleep(4); idle = (cpu() - c0) / 4 * 100
c0, t0 = cpu(), time.time()
for k in range(16): ctl("focus", "east" if k % 8 < 4 else "west"); time.sleep(0.18)
busy = (cpu() - c0) / (time.time() - t0) * 100
rss = int(subprocess.run(["ps", "-o", "rss=", "-p", pid], capture_output=True, text=True).stdout) / 1024
n, avg, worst = ctl("test", "stats").split()
print(f"     {n} animation frames, {avg} ms average, {worst} ms worst (a 120 Hz frame is 8.3 ms)")
slow = ctl("test", "slow").strip().splitlines()
print("     over 4 ms:", len(slow), *slow[:12], sep="\n       ")
check("no animation step takes a whole 60 Hz frame", float(avg) < 2 and float(worst) < 16, worst)
print(f"     idle CPU {idle:.1f}%, CPU while sliding nonstop {busy:.1f}%, memory {rss:.0f} MB")
check("idle uses no CPU", idle < 0.5, idle)

originals = {}
for l in open(WORK + "/before"):
    i, x, y, w, h, on = l.split(); originals[int(i)] = tuple(map(float, (x, y, w, h)))
tab = next(w["id"] for c in strip()["columns"] for w in c["windows"] if w["title"].startswith("A6"))
subprocess.run(["kill", pid]); time.sleep(0.9)
r = real()
off = [(i, r.get(i), o) for i, o in originals.items() if i in r and any(abs(p - q) > 3 for p, q in zip(r[i], o))]
check("quitting puts windows back", not off, off)
check("including the one showing a native tab", any(all(abs(p - q) <= 3 for p, q in zip(r[tab], o)) for o in originals.values()), r.get(tab))
print("all good" if not fails else f"{fails} failed")
sys.exit(1 if fails else 0)
