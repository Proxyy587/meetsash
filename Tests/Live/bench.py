"""Measures one build of Sash. Run by scripts/bench.sh, which compares builds. Takes about 45 seconds.

It uses four windows of two small test apps. The window server is asked where they are every 3 ms, and the test apps
note when they get the keyboard, so nothing here relies on what Sash says about itself. A part that someone disturbed by
using the Mac is measured again."""
import ctypes, json, os, signal, statistics, subprocess, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live import *

lib, libc = ctypes.CDLL("/usr/lib/libproc.dylib"), ctypes.CDLL(None)
class Base(ctypes.Structure): _fields_ = [("n", ctypes.c_uint32), ("d", ctypes.c_uint32)]
base = Base(); libc.mach_timebase_info(ctypes.byref(base))
def usage():
    """CPU seconds, times woken, and memory in MB as Activity Monitor counts it."""
    b = (ctypes.c_uint64 * 64)()
    assert lib.proc_pid_rusage(pid, 4, ctypes.byref(b)) == 0
    v = b[2:]   # after a 16-byte id
    return (v[0] + v[1]) * base.n / base.d / 1e9, v[2] + v[3], v[7] / 1048576

pid = int(os.environ["SASH"]); out = {}
def mid(v): return statistics.median(v) if v else float("nan")
def high(v): return sorted(v)[int(len(v) * 0.9)] if v else float("nan")

cg = ctypes.CDLL("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics")
cg.CGEventSourceSecondsSinceLastEventType.restype = ctypes.c_double
def untouched(): return cg.CGEventSourceSecondsSinceLastEventType(1, ctypes.c_uint32(0xFFFFFFFF))   # real mouse and keys only

def quiet(part, *args):
    """Runs one part, and runs it again if someone used the Mac meanwhile or the windows did not do what was asked."""
    for _ in range(6):
        end = time.monotonic() + 30
        while untouched() < 1.5 and time.monotonic() < end: time.sleep(0.2)
        t = time.monotonic()
        try: found = part(*args)
        except AssertionError as e: print("  again:", e, file=sys.stderr); time.sleep(1); continue
        if untouched() > time.monotonic() - t: out.update(found); return
        print("  again: someone used the Mac during", part.__name__, *args, file=sys.stderr)
    raise AssertionError("the Mac was in use")

def hops(name, count):
    """Goes from window to window, one at a time, and notes when things happen."""
    marks = []
    def go():
        time.sleep(0.1)
        for i in range(count):
            marks.append(time.monotonic() * 1000); ctl("focus", "east" if i % 6 < 3 else "west"); time.sleep(0.62)
    t = threading.Thread(target=go); t.start(); lines = ask(f"watch {count * 0.63 + 0.3}"); t.join()
    keys = []
    for tag in "AB":
        f = f"{WORK}/keys-{tag}"; send(tag, f"keys {f}"); time.sleep(0.2); keys += [float(l.split()[0]) for l in open(f)]
    tracks = {}
    for l in lines: ms, i, x, _ = l.split(); tracks.setdefault(i, []).append(float(ms))
    first, land, keyed, shown, due = [], [], [], 0, 0
    for begin, end in zip(marks, marks[1:] + [marks[-1] + 620]):
        moves = [[t for t in tr[1:] if begin <= t < end] for tr in tracks.values()]
        moves = [m for m in moves if len(m) > 3]
        if moves:
            first.append(min(m[0] for m in moves) - begin); land.append(max(m[-1] for m in moves) - begin)
            for m in moves: shown += len(m); due += max(len(m), round((m[-1] - m[0]) / FRAME) + 1)
        if os.environ.get('EACH'): print(name, [sorted(round(t - begin) for t in m) for m in moves], 'key', [round(t - begin) for t in keys if begin <= t < end])
        k = [t for t in keys if begin <= t < end]
        if k: keyed.append(k[0] - begin)
    assert len(first) >= count * 0.8 and len(keyed) >= count * 0.8, (name, len(first), len(keyed))
    return {name: {"moves": mid(first), "moves90": high(first), "typing": mid(keyed), "typing90": high(keyed), "lands": mid(land), "frames": shown / due * 100}}

def sliding():
    got = []; w = threading.Thread(target=lambda: got.extend(ask("watch 4"))); w.start(); a = usage(); t = time.monotonic()
    while time.monotonic() - t < 4: ctl("focus", "first"); time.sleep(0.25); ctl("focus", "last"); time.sleep(0.25)
    b = usage(); took = time.monotonic() - t; w.join()
    steps = len({l.split()[0] for l in got}); assert steps > 120, f"the row hardly moved ({steps} steps)"
    return {"sliding CPU": (b[0] - a[0]) / took * 100}

def resting():
    time.sleep(2); a = usage(); t = time.monotonic(); time.sleep(8); b = usage(); took = time.monotonic() - t
    assert b[2] < 20, "one of Sash's own windows was opened"
    return {"idle CPU": (b[0] - a[0]) / took * 100, "idle wakes": (b[1] - a[1]) / took, "memory": b[2]}

FRAME = 1000 / float(os.environ.get("HZ", 60))
send("B", "open 800 500"); time.sleep(0.5); ctl("focus", "first")
for _ in range(4): ctl("width", "0.75"); time.sleep(0.4); ctl("focus", "east"); time.sleep(0.4)
ctl("focus", "first"); time.sleep(0.8)
quiet(hops, "warm-up", 6); quiet(hops, "light", 18)
if not os.environ.get("QUICK"):   # one part only, while trying things out
    send("B", "heavy 10 80 200"); time.sleep(0.4); quiet(hops, "warm-up", 6); quiet(hops, "busy", 18)
send("B", "heavy 0 0 0"); time.sleep(1.5)
quiet(sliding); quiet(resting); del out["warm-up"]

if os.environ.get("QUICK"): print("RESULT " + json.dumps(out)); raise SystemExit
starts = []; run = None
for _ in range(4):
    os.kill(pid, signal.SIGTERM)
    if run: run.wait()
    time.sleep(1.2); t = time.monotonic()
    run = subprocess.Popen([os.environ["SASH_BIN"]], stderr=subprocess.DEVNULL); pid = run.pid
    while True:
        try:
            if ctl("status").strip() == "on": break
        except OSError: pass
        time.sleep(0.002)
        assert time.monotonic() - t < 10
    starts.append((time.monotonic() - t) * 1000); time.sleep(0.6)
run.terminate(); run.wait(); out["start"] = mid(starts[1:])
print("RESULT " + json.dumps(out))
