# Benchmarks

How fast Sash is, measured from the outside and compared with the version before it.

Measured on 28 December 2026. Each number is the middle one of three rounds.

| | 1.2.0 | 1.2.1 |
| --- | ---: | ---: |
| First movement after the key, light apps | 32 ms | 42 ms |
| Keyboard ready in the new window, light apps | 283 ms | 12 ms |
| Same, slowest tenth, light apps | 292 ms | 273 ms |
| Row has landed, light apps | 277 ms | 280 ms |
| Frames shown on time, light apps | 94.5 % | 97.4 % |
| First movement after the key, one busy app | 35 ms | 24 ms |
| Keyboard ready in the new window, one busy app | 388 ms | 369 ms |
| Same, slowest tenth, one busy app | 494 ms | 480 ms |
| Row has landed, one busy app | 285 ms | 279 ms |
| Frames shown on time, one busy app | 82.8 % | 85.4 % |
| CPU while sliding nonstop | 5.4 % | 4.9 % |
| CPU at rest | 0.02 % | 0.01 % |
| Wake-ups at rest | 0.62 /s | 0.37 /s |
| Memory | 11.5 MB | 11.5 MB |
| Start until ready | 111 ms | 115 ms |

In short: when the next app answers quickly, you can type in it after about 12 ms instead of 283 ms. The row then sets off 10 ms later than before, because it waits for the keyboard to change hands so that all windows leave together. It lands at the same time, with fewer frames missed.

It is not that quick every time. Now and then an app still gets the keyboard when the row lands, which is what the slowest tenth shows.

With a busy app, the frames varied between rounds, from 80% to 85% in 1.2.0 and from 75% to 86% in 1.2.1. So neither is better there.

| Size of 1.2.1 | |
| --- | ---: |
| Download | 3.8 MB |
| App | 6.2 MB |
| Memory with Settings and the map opened | 46 MB |

## What the numbers mean

- **First movement after the key:** from the shortcut until macOS reports the first window in a new place.
- **Keyboard ready in the new window:** from the shortcut until the new window can take your typing.
- **Row has landed:** until the last window stops. A slide is meant to take this long, so shorter is not better.
- **Frames shown on time:** how many screen refreshes during a slide had a new window position. 100% is perfect.
- **Same, slowest tenth:** nine out of ten steps were at least this quick.
- **CPU:** 100% is one processor core.
- **Memory:** as Activity Monitor counts it, before you open any of Sash's own windows. Those bring pictures with them, and Sash keeps those for next time.

A busy app here is one that takes 10 ms for every move, 80 ms for every new size and 200 ms to accept the keyboard.

## How it is measured

- Two small test apps with four windows, each three quarters of the screen wide, so every step makes the row slide
- 18 steps from window to window for each kind of app, 0.62 seconds apart
- The script asks macOS where the windows are every 3 ms, and the test apps note when they get the keyboard. Nothing relies on what Sash says about itself
- The versions take turns, three rounds each, and the table shows the middle one of the three
- A part that someone disturbed by using the Mac is measured again

## What it does not tell you

- It is one Mac: an M4 with ten cores, macOS 26.6 and its built-in 60 Hz display. Yours will give other numbers
- The test apps are small. Real apps are slower to move, and each in its own way
- An app that froze lately, or that Sash has not measured yet, still gets the keyboard when the row lands. That is on purpose, because its window would stop halfway otherwise

## Measure it yourself

You need Xcode's command line tools and a few minutes without touching the Mac. Terminal needs the Accessibility permission. Only the test windows are moved.

```bash
swift build -c release
scripts/bench.sh new=.build/release/Sash
```

To compare two versions, build both and name them both:

```bash
scripts/bench.sh old=path/to/old/Sash new=.build/release/Sash
```

[scripts/bench.sh](../scripts/bench.sh) runs the rounds, and [Tests/Live/bench.py](../Tests/Live/bench.py) does the measuring.
