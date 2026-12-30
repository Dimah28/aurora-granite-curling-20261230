# AURORA GRANITE: 4 ends, 6 stones a side, draw/guard/takeout/freeze calls, sweeping that bends the line, a skip AI that reads the house, hammer and blank-end rules

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Dimah28/aurora-granite-curling-20261230/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Dimah28/aurora-granite-curling-20261230/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling match under the northern lights, in one static page:
top-down pebbled sheet, painted house, hog/tee/centre lines, free-guard
zone, brush trails and a sport scoreboard with hammer dot.

- **Match**: 4 ends, 6 stones a side, alternating delivery, hammer and
  last-stone advantage, blank end keeps the hammer, tied match goes to an
  extra end. You (red) vs a skip AI (yellow) that reads the house.
- **Calls**: 1 Draw, 2 Guard, 3 Takeout, 4 Freeze — each sets its target
  and weight; mouse aims along a dotted curl preview, Q/E flips the turn,
  hold SPACE to build weight and release to deliver.
- **Physics**: friction, curl that bites late as the stone slows, elastic
  granite collisions for real takeouts, hog-line removal, free-guard-zone
  protection before the 5th stone.
- **Sweeping**: scrub the mouse or hold SPACE while your stone slides —
  less friction, straighter curl, visible brush trail and ice spray. The
  AI sweeps its own stones when they look short.
- **Polish**: aurora boards, floodlights, thrower at the hack, rotating
  handles, synthesised WebAudio (slide rumble, clack, swish, chime),
  help overlay (H), mute (M), restart (R), demo states (D or ?demo=1..4).

## Play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No build step, no network requests, keyboard + mouse.

## Hand in

`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json` via the vendored
make.fun library in `vendor/makefun-game.ts`.

Source is split one job per file under `game/js/`: `stone-physics.js`,
`sheet-renderer.js`, `shot-aiming.js`, `sweeping.js`, `skip-ai.js`,
`end-scoring.js`, `scoreboard.js`, `sound-synth.js`, `demo-states.js`,
`main-game.js`.

MIT licensed — see `LICENSE`.
