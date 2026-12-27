# Determine

3D minesweeper that never makes you guess. Some cubes in the block hide mines. Open all the others. The numbers
left behind count the mines among the up to 26 cubes that touch them.

Runs in any current browser on a laptop, phone or tablet, installs as an app, and works offline.

```bash
npm install
npm run dev        # play at http://localhost:5173
npm run build      # the finished site, in dist/
npm run preview    # that, with leaderboard, races and accounts, at http://localhost:4199
```

## Controls

| | MacBook trackpad | Mouse | Touch |
| --- | --- | --- | --- |
| Turn | two-finger swipe, or drag | drag | drag |
| Zoom, right into the block | pinch | wheel | pinch |
| Slide | Shift + drag | Shift or right drag | two fingers |
| Open | click, or point and press Space | click | tap |
| Reach a cube behind others | click in the crack between them | click in the crack | zoom in |
| Flag | two-finger click, or point and press F | right click | hold, or the Flag tool |

`X` spreads the cubes, `H` hints, `C` recentres, `N` starts a new board, `M` mutes, arrow keys
move between cubes, `Esc` steps back out of anything. Everything is listed under How to play.

## What is in it

- **New game**: easy, medium, hard or custom, twelve shapes, two sets of rules.
  Classic flags mines. Defuse takes them out, and the numbers drop as they go.
- **Competitive or easy mode**: a new game is competitive, without hints, taking back or help with numbers. Easy mode
  has all of that, and its own best times.
- **Help with numbers**, off until you want it: light up what a number touches, open the rest around it on a click or
  with the last flag. Games with that help set no records.
- **Daily**: one board a day, the same for everyone, with a leaderboard for first tries.
- **Races**: up to four players on the same block, live, from a link.
- **Challenge links**: send a friend the board you just cleared and the time to beat.
- **Missions**: 24 blocks with up to three flags each.
- **No guessing**: every new board is proven solvable by logic from the first cube you open.
- **Hints that explain themselves**, take-backs, a lesson, reduced motion, single-colour numbers.
- **Themes and cube styles** to earn by playing.
- **Five languages**: English, French, Spanish, German, Portuguese.
- **Progress on every device** with a passkey. No email, no password. Optional.

## How it is built

TypeScript, three.js for WebGL 2, Preact for the interface, Vite. No asset files: sounds are
synthesised and shapes are code. One small Cloudflare Worker runs the online parts; everything else works without it.
It keeps anonymous daily totals and nothing about anybody. How that works, and how to put it online:
[docs/ONLINE.md](docs/ONLINE.md).

    src/core     rules, solver, generator, levels. No DOM.
    src/render   scene, shaders, camera, explosion physics.
    src/app      session, input, saving.
    src/ui       menus and in-game controls.
    src/audio    sound synthesis.
    src/online   leaderboard, races, accounts, anonymous counts.
    src/i18n     the words, in five languages.
    server       the Worker.

[docs/SPEC.md](docs/SPEC.md) has the requirements and the reasoning behind them.

## Tests

```bash
npm test                                   # rules, solver against brute force, every level, a year of dailies
npx playwright install webkit firefox      # once; Chrome itself must be installed
npm run build && npm run e2e -- --project=chrome --project=webkit --project=firefox --project=phone --project=iphone --project=online
npm run e2e -- --project=perf --workers=1  # frame timing, run alone
```

The end-to-end tests use real mouse, wheel, touch and key events, and include a bot that wins whole games by
looking at the screen and clicking.
