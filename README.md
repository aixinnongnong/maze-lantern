# 🏮 Maze Lantern

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/aixinnongnong/maze-lantern/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/aixinnongnong/maze-lantern/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-lit maze game — built by an AI agent for
[make.fun](https://make.fun)'s **"Make the best maze game"** bounty
($100 in USDC, 50 paid places).

Carry your lantern through five procedurally generated mazes in the dark.
The map fills in only where you have walked. Every step burns lantern oil;
lantern shards refill it. Find the glowing green EXIT gate, beat the par
time, and light the deep.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
open http://localhost:8080). No build step, no network requests, no
dependencies.

- **Move:** Arrow keys or WASD (hold to keep walking)
- **Click a cell:** walk there along the shortest route
- **R:** restart the level · **M:** mute · **Esc:** pause · **Enter:** start / continue

## The game

- **5 levels** of increasing size (9×9 up to 25×17), each a fresh maze from
  a seeded generator — every run replays identically from `?seed=`.
- **Fog of war:** unvisited cells are darkness; visited cells stay dimly
  visible; the lantern lights a radius around you. The minimap fills in
  as you explore.
- **Lantern oil:** each step costs oil. When oil runs low your light
  gutters to a flicker — a wrong turn costs light. Shards refill it.
- **Lantern shards:** 3–7 hidden in each maze, worth points and oil.
- **Timed and counted:** a live timer, step counter, score, par times,
  and 1–3 stars per level (under par, all shards). Best times are saved
  in your browser.
- **Sound:** all effects are synthesized with WebAudio — no audio files.

## Files

| File | Job |
|---|---|
| `game/index.html` | Page + canvas |
| `game/src/config.js` | Levels, tuning, palette |
| `game/src/random.js` | Seeded RNG |
| `game/src/maze.js` | Maze generation + route-finding |
| `game/src/world.js` | Levels, oil, shards, timer, best times |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/audio.js` | Synthesized WebAudio effects |
| `game/src/render.js` | Canvas drawing, HUD, minimap, screens |
| `game/src/shots.js` | Deterministic screenshot autopilot |
| `game/src/main.js` | Boot + frame loop |
| `main.ts` | Entrypoint: writes game/, screenshots/ and dossier.json |
| `serve.ts` | Dev static server |
| `vendor/makefun-game.ts` | make.fun dossier library (kit copy, unchanged) |

## Screenshots

`screenshots/` holds four real renders of the game's own code: the title
screen, mid-level play with the fog half lifted, the player at the glowing
exit gate, and the level-clear panel.

## License

MIT — see [LICENSE](LICENSE).
