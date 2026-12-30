# Aurora Curling Club

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mingyi0724/aurora-curling-club/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mingyi0724/aurora-curling-club/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Play red for **Aurora** against the blue stones of **Frostbite** in a four-end curling match under the northern lights.

## Run locally

Use Node.js 22.18+ or 24+ from this directory.

```sh
node serve.ts
```

Open [localhost:8080](http://localhost:8080/) in a desktop browser. The game runs entirely from the static files in `game/`. Any local static server that serves JavaScript modules also works. No build, dependencies, downloads or internet connection are needed to play.

## How to play

1. Click **Start Match** or press **Enter**. Each team throws four stones per end. Aurora opens the first end. The hammer marks the team that throws last.
2. Move the mouse over the ice to aim. Use **A / D**, **← / →** or the curl buttons to bend left or right. The dotted line predicts the path to the first hit or stopping point. The thin straight line shows the initial direction.
3. Hold **Space** or the left mouse button. Release to throw. The meter cycles up and down. Try a **56% draw** on the opening line to land near the button, the center of the rings.
4. To sweep during the slide, hold **Space** again or move the mouse back and forth. Sweeping keeps the stone traveling farther and straighter. Ease off to let it curl.
5. Press **M** or click the speaker to toggle sound. Use **Enter** or the highlighted button to advance after scoring, see the final result and play again.
6. Press **H** to pause and view the controls. Press **H** again or **Escape** to resume. Releasing a charge while help is open cancels that throw without using a stone.

| Weight | How to use it |
| --- | --- |
| Short | A stone that fails to clear the far hog line without hitting another stone is removed. |
| Guard | Stop in front of the rings to block a lane. |
| Draw | Land in the rings, or stop against another stone for a freeze. |
| Takeout | Strike another stone hard enough to drive it out. Hit a friendly guard to raise it into the house. |

The weight bands assume an open, centered line without sweeping. Check the moving guide for the effects of angle, weight and sweeping. A stone that touches a side board or passes fully beyond the back line leaves play.

## Scoring

Only stones touching the house count. The team closest to the button gets one point for each of its stones closer than the other team's best. The end summary numbers the counting stones in gold. The team that didn't score gets the next hammer. A blank end leaves the hammer unchanged. The highest total after four ends wins. Equal totals finish in a tie.

## Features

- An original 1280 × 720 Canvas 2D arena scales to the browser window, with textured ice, team crests, a moving camera and animated brush strokes.
- A fixed 120 Hz simulation handles friction, curl, sweeping, collisions, takeouts and raises. The aim guide and opponent use the same motion model.
- Frostbite checks open lanes and chooses guards, draws, freezes and takeouts with small variations in aim and weight.
- Web Audio synthesizes sliding ice, impacts and cheering. Play works with sound off or unavailable.

## Replays and tests

The four paused scenes use the match renderer. Their capture names and query strings are in [shots.json](shots.json).

| Capture | Local preview |
| --- | --- |
| 1-cover.jpg | [Third end, Aurora sweeping with the hammer](http://localhost:8080/?shot=cover) |
| 2-aim.jpg | [Charging a draw](http://localhost:8080/?shot=aim) |
| 3-sweep.jpg | [Close approach past a guard](http://localhost:8080/?shot=sweep) |
| 4-score.jpg | [Two counting stones and the updated scoreboard](http://localhost:8080/?shot=score) |

Open [the autotest](http://localhost:8080/?autotest=1) to simulate six checks, including an eight-throw end. The tab title and console show the same result. Run the physics and match tests directly with Node.

```sh
for file in game/src/*.js tests/*.mjs; do node --check "$file" || exit 1; done
node tests/physics.mjs
node tests/match.mjs
```

After the four captures have been placed in `screenshots/`, run `MAKEFUN_OUTPUT_DIR=out node main.ts` to package a local copy and its dossier.
