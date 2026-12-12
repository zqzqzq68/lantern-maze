# lantern-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zqzqzq68/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zqzqzq68/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**The Sunken Lantern** — a maze game of fog, keys and dwindling oil. Six sunken mazes beneath a harbour: chart the map as you walk (it fills in cell by cell), gather every ember key, and reach the glowing exit gate before your lantern oil runs dry. Flares reveal the chart, a pick breaks cracked walls into shortcuts, chalk marks your forks, snares spill your oil, and gloom wisps hunt the deep corridors. Every run is timed and counted — time, steps, keys, oil and charted share all feed the score. Keyboard (WASD/arrows, Shift sprint, F flare, B break, C chalk) and mouse (click a corridor to walk there). Static files, no build step, no network requests, all sound synthesised in WebAudio.

## Run it

```sh
node serve.ts
# then open http://localhost:18091 in desktop Chrome
```

Hand-in program (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/style.css` — page, HUD, map panel
- `game/src/maze.js` — maze carving, braiding, A* route-finding, item placement
- `game/src/levels.js` — the six descents and their difficulty knobs
- `game/src/render.js` — lantern-lit maze rendering, fog, gate beacon
- `game/src/minimap.js` — the chart that fills as you explore
- `game/src/main.js` — game state, movement, tools, wisps, scoring
- `game/src/audio.js` — synthesised WebAudio sound, no audio files
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=nfkp8azx&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
