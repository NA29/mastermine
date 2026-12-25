# Fathom: product spec

Fathom is minesweeper with depth. A lattice of cubes hangs in water. Some hold naval mines. Numbers
left behind by opened cubes say how many of the (up to 26) touching cubes are mined.

The reference is egraether's Mine3D. This is a new game, not a port: no code or assets are reused.

## What was wrong with the original, and our answer

| Problem in Mine3D | Answer in Fathom |
| --- | --- |
| Click held > 250 ms is silently dropped | Clicks are decided by travel, never by time |
| Needs right-drag, middle-click, mouse wheel | Trackpad first: two-finger swipe orbits, pinch zooms, keys act on the hovered cube |
| Camera recentres while you aim | Camera only moves when the player asks |
| Cannot tell which cubes a number refers to | Hover lights up a number's neighbours; click isolates them |
| Cannot see inside the block | Peel (hide outer layers) and Spread (pull cubes apart) |
| Finished numbers clutter the space | Numbers with nothing left to say fade out |
| Boards often end in a coin flip | Boards are proven solvable by logic from the first click |
| Flat look, no feedback | Voxel-lit cubes, spring and rigid-body motion, synthesised sound |
| No touch support | Tap, hold, drag, pinch; thumb-reach tool switch |

## Requirements

### R1 Rules
- R1.1 First opened cube and all its neighbours are never mines (when the board has room).
- R1.2 Opening a 0 opens its whole connected region.
- R1.3 Classic: flag mines. Win when every safe cube is open.
- R1.4 Sweep: defuse mines instead. A defused mine lowers its neighbours' numbers, a number that reaches 0
  opens its neighbours. Defusing a safe cube loses.
- R1.5 Chord: clicking a number whose flags match opens the rest.
- R1.6 "No guessing" is on by default. The solver proves the board from the first click.
- R1.7 Same seed + same first cube = same board, on every machine.
- R1.8 After a loss, one can rewind the fatal move. The run is then marked assisted and sets no records.

### R2 Controls
- R2.1 MacBook trackpad: swipe orbit, pinch zoom, click open, two-finger click flag. No drag needed.
- R2.2 Mouse: drag orbit, wheel zoom, click open, right click flag. Trackpad/mouse is detected; can be forced.
- R2.3 Touch: drag orbit, pinch zoom, tap acts with the chosen tool, hold does the other action.
- R2.4 Keyboard: every action reachable, including moving a cursor through the lattice.
- R2.5 A drag never opens a cube. A slow click always does. A tap that stops a spin does nothing else.
- R2.6 The page never scrolls, zooms, selects text or opens a context menu during play.

### R3 Reading the board
- R3.1 Hover a number: its unresolved neighbours light up.
- R3.2 Click an unsatisfied number: isolate it. Unrelated cubes shrink to specks. Esc or empty click leaves.
- R3.3 Peel up to all but one layer from the side facing the camera. Spread to about 2x pitch.
- R3.4 Hints name the numbers that justify the move, in words, and light them up.

### R4 Content
- R4.1 Free dive: easy, medium, hard, custom; classic and sweep; several shapes.
- R4.2 Expedition: at least 20 hand-tuned levels over ocean zones, varied shapes, up to 3 stars each.
- R4.3 Daily dive: same board for everyone that day, streak, shareable result.
- R4.4 Interactive tutorial, worded for the device in use.
- R4.5 Logbook: best times, win rate, streaks per difficulty.
- R4.6 Unfinished games resume after a reload.

### R5 Look, sound, feel
- R5.1 Every action answers within one frame, visually and audibly.
- R5.2 Loss is a physical event: cubes are thrown, collide, and drift back to show the board.
- R5.3 Win is a celebration distinct from anything else in the game.
- R5.4 At least four themes. Numbers stay legible in all of them.
- R5.5 Reduced motion, sound, ambience, haptics and colour-blind-safe numbers are respected or offered.

### R6 Performance
- R6.1 10x10x10 board: 60 fps sustained while orbiting on the target Mac at DPR 2, p95 frame < 17 ms.
- R6.2 CPU work per frame (JS) under 4 ms p95 on that board, also during a full cascade.
- R6.3 Resolution adapts when the GPU cannot keep up. Rendering slows down when nothing moves.
- R6.4 Board generation never blocks the main thread.
- R6.5 First load under 350 kB gzipped of JS.

### R7 Quality
- R7.1 No console errors in any flow. R7.2 Works from 360x640 to 2560x1440, portrait and landscape.
- R7.3 Installable, playable offline after first load.

## Architecture

    core/    pure rules, topology, solver, generator. No DOM, no three.js. Unit tested.
    render/  three.js scene. Reads a Game, plays move events. Knows nothing of menus.
    app/     session, input, persistence. Wires core to render.
    ui/      Preact components over signals.
    audio/   WebAudio synthesis.

Moves flow one way: input -> session -> core returns a Move (list of events) -> render and audio play it.
Rules never wait for animation: input is accepted while a cascade is still playing.

## How it is judged

1. Unit tests on the core, including a brute-force oracle for the solver.
2. End-to-end tests with real pointer, wheel, touch and key events in Chrome, WebKit and mobile emulation.
3. A bot that plays whole games through the screen: it projects cubes to pixels and clicks them.
4. Frame timing on the largest standard board.
5. Independent reviewers (different models) scoring: rules, controls, visuals, UI, fun, performance.
   Anything under 8/10, and any reproducible bug, goes back to work.
