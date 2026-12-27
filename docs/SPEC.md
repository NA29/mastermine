# Mastermine: product spec

Mastermine is 3D minesweeper. A block of cubes hangs in a tiled room. Some hold mines. Numbers left behind by
opened cubes say how many of the (up to 26) touching cubes are mined. The name has "mine" in it, and the
mines are what you outwit: every board can be worked out, none needs a guess.

The reference is egraether's Mine3D. This is a new game, not a port: no code or assets are reused.

## What was wrong with the original, and our answer

| Problem in Mine3D | Answer in Mastermine |
| --- | --- |
| Click held > 250 ms is silently dropped | Clicks are decided by travel, never by time |
| Needs right-drag, middle-click, mouse wheel | Trackpad first: two-finger swipe orbits, pinch zooms, keys act on the hovered cube |
| Camera recentres while you aim | Camera only moves when the player asks |
| Cannot tell which cubes a number refers to | In easy mode, a number lights up its neighbours |
| Cannot see inside the block | Zooming in leads into it: cubes dissolve as the view reaches them. Flags can be seen through, and a crack leads to the cube behind it |
| Finished numbers clutter the space | In easy mode, numbers with nothing left to say go away |
| Boards often end in a coin flip | Boards are proven solvable by logic from the first click |
| Flat look, no feedback | Voxel-lit cubes, spring and rigid-body motion, synthesised sound |
| No touch support | Tap, hold, drag, pinch; thumb-reach tool switch |

## Requirements

### R1 Rules
- R1.1 First opened cube and all its neighbours are never mines (when the board has room).
- R1.2 Opening a 0 opens its whole connected region.
- R1.3 Classic: flag mines. Win when every safe cube is open.
- R1.4 Defuse (`sweep` in code): take mines out instead. A defused mine lowers its neighbours' numbers, a number that reaches 0
  opens its neighbours. Defusing a safe cube loses.
- R1.5 In easy mode, a click on a number that has all its flags opens the rest around it, and a right click on one with as many closed cubes as mines flags them.
- R1.9 There are two ways to play and nothing to set up in either. Competitive is the default: no hints, no taking back, no help with numbers, and every number stays. Easy mode has all of it at once: hints, taking back, R1.5, R3.1, R3.2, and finished numbers go away. Each keeps its own best times. Dailies, races and challenges have the competitive rules for numbers. Missions and the lesson have the easy ones.
- R1.10 A game with a hint or a move taken back sets no records. The server refuses R1.5 in a daily. Only competitive wins can be sent as a challenge.
- R1.6 No board needs a guess. The solver proves the board from the first click.
- R1.7 Same seed + same first cube = same board, on every machine.
- R1.8 After a loss, one can rewind the fatal move. The run is then marked assisted and sets no records.
  Only the mine that was hit is shown until the player gives up on the board.

### R2 Controls
- R2.1 MacBook trackpad: swipe orbit, pinch zoom, click open, two-finger click flag. No drag needed.
- R2.2 Mouse: drag orbit, wheel zoom, click open, right click flag. Trackpad or mouse is detected.
- R2.3 Touch: drag orbit, pinch zoom, tap acts with the chosen tool, hold does the other action.
- R2.4 Keyboard: every action reachable, including moving a cursor through the lattice.
- R2.5 A drag never opens a cube. A slow click always does. A tap that stops a spin does nothing else.
- R2.5a The near side of the block keeps up with a finger, no faster. A flick coasts at most some 75 degrees and rests within a second. Letting go slowly leaves the block where it is.
- R2.6 A double-click counts once. A click counts for nothing while the view moves by itself, or on a cube that popped back a moment ago. Where a click lands always matches what is on screen, to the frame. A crack between cubes leads to the cube behind (R3.11). Fingers are too wide for that and get the nearest cube.
- R2.7 A new board started over an unfinished one can be undone.
- R2.8 The page never scrolls, zooms, selects text or opens a context menu during play.

### R3 Reading the board
- R3.0 In competitive games a number is only a number: pointing at it does nothing, and a click goes to the cube behind it.
- R3.1 In easy mode, hover a number: its unresolved neighbours light up.
- R3.2 In easy mode, click an unsatisfied number: it stands on a plate and its closed cubes light up. The view never moves. Z (or holding it, on touch) isolates it: unrelated cubes shrink to specks. Esc or an empty click leaves.
- R3.4 Hints name the numbers that justify the move, in words, and put them on a plate. Red only ever means a flag; a hinted mine is a cube in the hint colour with a mine on it.
- R3.5 No number is ever left out or faded because another stands in front of it. Near ones are drawn over far ones.
- R3.10 Every cube keeps its size, flagged or not: size is what tells how far away something is. (Half-size flags were tried and read as distant ones.) Flags can be seen through, but only the nearest one is drawn, because a few layers of red are unreadable. Once no closed cube touches a flag, or any number beside it, it fades to a faint one and clicks go through it to whatever is behind. That it fades says nothing about whether it is right. A flag just placed is not clicked through until the pointer has left it.
- R3.11 A cube pointed at of which less than a quarter shows gets brackets at its corners, drawn over what covers it. Any other only lights up. They turn red with a flag, which then shows through.
- R3.9 Closed cubes are solid, until the view comes within reach. Then they dissolve, with their shade, and clicks pass through them. The middle of the block is solid at the closest zoom.
- R3.8 Digits are pixel shapes with thin strokes, no taller than a third of a cube from afar and a fifth close up (more on phones), with a hairline and no glow: enough to part them from the room, not enough to notice on a cube.
- R3.7 A number never changes size, whatever is hovered, hinted or in front of it.
- R3.6 Whatever a hint or a lesson points at can be seen and clicked from any side.

### R4 Content
- R4.1 New game: easy, medium, hard, custom; classic and defuse; several shapes.
- R4.2 Missions: at least 20 hand-tuned blocks in groups, varied shapes, up to 3 flags each.
- R4.3 Daily: same board for everyone that day, streak, shareable result.
- R4.4 Interactive tutorial, worded for the device in use.
- R4.5 Stats: best times, win rate, streaks per difficulty.
- R4.6 Unfinished games resume after a reload, from the title screen.
- R4.7 What there is to play and to set lives on the title screen and in the menu. While playing, the screen shows the board, the counters, the menu key and sound. Open and Flag appear for fingers only, Hint in easy mode only.
- R4.8 Settings are only what the game cannot decide: theme, cubes, volume, less motion, single-colour numbers. Anything that changes the rules or the controls belongs to R1.9 or is decided for everyone.

### R5 Look, sound, feel
- R5.1 Every action answers within one frame, visually and audibly.
- R5.2 Loss is a physical event: cubes are thrown, collide, and drift back to show the board.
- R5.3 Win is a celebration distinct from anything else in the game.
- R5.4 At least four themes. Numbers stay legible in all of them.
- R5.5 Reduced motion, sound, haptics and colour-blind-safe numbers are respected or offered.

### R6 Performance
- R6.1 10x10x10 board: 60 fps sustained while orbiting on the target Mac at DPR 2, p95 frame < 17 ms.
- R6.2 CPU work per frame (JS) under 4 ms p95 on that board, also during a full cascade.
- R6.3 Resolution adapts when the GPU cannot keep up. Rendering slows down when nothing moves.
- R6.4 Board generation never blocks the main thread.
- R6.5 First load under 350 kB gzipped of JS.

### R7 Quality
- R7.1 No console errors in any flow. R7.2 Works from 360x640 to 2560x1440, portrait and landscape.
- R7.3 Installable, playable offline after first load.

### R8 Identity
- R8.1 Everything comes from minesweeper itself: grey square cubes with a flat bevel, the blue 1, green 2, red 3 colour
  code, red seven-segment counters, a yellow face between them that is the new-game button. The face is a cube.
- R8.2 One rule for the interface: what stands up can be pressed, what lies flat is there to be read.
  On means flagged. Progress is flags. The title menu is a patch of unopened field.
- R8.3 It must not look machine-made. Not allowed: italic serif headlines, cream paper, purple gradients, glass,
  glow, rounded floating cards, eyebrow labels, emoji, decorative icons in circles, taglines in threes, dashes and
  dots as decoration, "from X to Y" copy, themed vocabulary where a plain word exists.
- R8.4 Something should make the player smile: the title block solves itself, the face holds its breath while a
  cube is held down, defused mines put on sunglasses, and after a win they line up for a photo.
- R8.5 Every theme is its own idea, not a recolour: Classic (1990), Night, Hazard (black on yellow), Felt (card table).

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
5. Independent reviewers (different models) scoring: rules, controls, visuals, UI, fun, performance,
   and identity (R8): would a design jury call this distinctive, tasteful and human-made?
   Anything under 8/10, and any reproducible bug, goes back to work.
