"""What every live check shares: talking to Sash, to the two test apps and to the window server."""
import json, os, socket, subprocess, sys, time
CTL, PROBE, WORK = os.environ["CTL"], os.environ["PROBE"], os.environ["WORK"]
fails = 0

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

def press(*codes):
    """Real key presses in whatever panel of Sash has the keyboard."""
    for c in codes: ctl("test", "press", str(c)); time.sleep(0.05)
    settle(0.2)
def window(t): return next((w for s in state()["strips"] for c in s["columns"] for w in c["windows"] if w["title"] == t), None)
def carry(t, x, y, *then, let_go=True):
    """Takes a window by its title bar to a point. `then` are more points on the way."""
    f = window(t)["frame"]
    ctl("test", "mouse", "down", str(f["x"] + 90), str(f["y"] + 12)); send(t[0], f"nudge {t}")
    for p in ((x, y), *then): ctl("test", "mouse", "down", *map(str, p)); time.sleep(0.3)
    if let_go: drop(*(then or ((x, y),))[-1])
def drop(x, y): ctl("test", "mouse", "up", str(x), str(y)); settle(0.6)
def finish():
    print("all good" if not fails else f"{fails} failed")
    sys.exit(1 if fails else 0)
