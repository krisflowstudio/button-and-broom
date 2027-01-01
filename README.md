# button-and-broom

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/krisflowstudio/button-and-broom/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/krisflowstudio/button-and-broom/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Button & Broom** is an original top-down curling club game for the desktop
browser: four ends against the Amber skip, with real curling flow — aim,
weight, handle (the stone curls as it slows), sweeping with a visible brush
trail, guards, draws, takeouts, hog-line and back-line house rules, hammer
rotation and proper end scoring.

Round 3 deepens the club game:

- **Changing ice** — every end plays differently: keen ice runs long,
  heavy ice dies early, championship ice in the fourth. Weight calls
  must adapt end to end.
- **Free Guard Zone** — in the first five stones an opponent guard
  cannot be removed, so early ends are about building behind cover.
- **Sweep stamina** — sweeping burns your sweepers' legs; hold too
  long and the brush fades. Ease off to recover, spend it at the hog line.
- **Skip grading** — every stone you throw is marked A+ to D, with a
  match report (buried draws, clean takeouts) at the final whistle.
- **A thinking rival** — the Amber skip draws, guards, takes out, and
  peels your guards to protect a late lead.
- **A living rink** — the skip stands in the house with broom planted
  on the called spot, the deliverer crouches in the hack, sweepers
  skate at full stretch, arena lights rake the pebble.

Three difficulty levels, a skip who calls the suggested shot (draw,
guard or takeout, with a target on the ice and a called-weight marker),
live lying-score readout and commentary, synthesised WebAudio sound
(granite clack, slide rumble, sweep, crowd swell), no libraries and no
network requests: plain static files under `game/`, split by job —
`core.js` state, ice and shot calling, `physics.js` stone motion and
scoring, `rival.js` the AI skip and grading, `rink.js` the arena,
`render.js` actors and interface, `input.js`, `audio.js`, `main.js`
the frame loop.

## How to play

- **Mouse** aims; **Q / E** choose the handle (curl direction).
- **T** takes the skip's suggested call (aim, handle and called weight).
- **Hold** mouse or Space to charge the weight (guard / draw / hit / peel
  zones), **release** to throw. A dotted ghost line previews the curl.
- While your stone slides, **hold** to sweep: it runs farther and straighter,
  but burns sweep stamina. Let go and the handle takes it.
- **H** rules, **M** sound, **R** restart. Only one team scores per end —
  one point per stone closer to the button than the rival's best.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Hand in / build the dossier the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`, the make.fun kit library, unchanged.

Screenshots in `screenshots/` are real renders of the game (posed states via
`?shot=cover|aim|house|score`, see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
