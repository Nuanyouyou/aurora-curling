# Aurora Curling — Northern Lights Championship

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Nuanyouyou/aurora-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Nuanyouyou/aurora-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game that plays offline in a desktop browser from its
own static files. Quick Match (4 ends), Tournament (6), a full Career
championship (8), Trick Shots (1 end, 4 stones) or Shootout
(2 ends, 3 stones) against the Ember AI skip, under the aurora and in
front of a crowd. Every throw starts with a called shot — draw, guard,
takeout, freeze or raise — planned from the live position by the same
shot-call book the AI skip uses. Eight stones a side, per-end ice
speed, end-by-end scoreboard, a live house-cam inset, skip shout banners,
match statistics with shot hit-rate, and an MVP panel.

![Sweeping a stone toward the house](screenshots/1-play.jpg)

## How to play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
npx serve game        # or any static file server
```

- **Call the shot** — click DRAW / GUARD / TAKEOUT / FREEZE / RAISE
  (or press Tab). The ★ is your skip's recommendation; the gold
  crosshair is where the stone should finish, and the plan presets
  aim, weight and curl for you to fine-tune.
- **Mouse** aims — the dotted line previews the curl and the dashed
  ring shows where the stone will stop.
- **Hold mouse / Space** to charge power, release to throw. Guard,
  draw and takeout weights are ticked on the power bar — they are
  genuinely different throws, and the ice speed (hog to tee, in
  seconds) changes every end.
- **Q / E** (or ← / →) sets curl: the stone bends as it slows down.
- **Hold the mouse while your stone slides** to sweep — sweeping
  polishes the ice (watch the brush trail), so the stone travels
  farther and curls less.
- Stones stopping short of the hog line are removed. The closest
  stone to the button scores one for every stone nearer than the
  opponent's best. The team that loses an end takes the hammer, and
  the scoreboard tracks every end, stones remaining and the hammer.
- **1 / 2 / 3** difficulty · **H** help · **P** pause · **M** mute ·
  **R** restart.

Each team throws eight stones per end, as in a real match. Sound is synthesized with
WebAudio — granite clacks, ice rumble and sweeping swishes — so the
game needs no audio files and makes no network requests.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in
  `game/src/` (`config`, `physics`, `shots`, `ai`, `crowd`, `effects`, `audio`,
  `render`, `main`),
  each with one clear job. No libraries.
- `screenshots/` — four real renders of the game (cover first),
  staged with `?shot=play|aim|title|end`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `shots.json` — the screenshot scenes and their file names.

## License

MIT — see `LICENSE`.
