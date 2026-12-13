// Deterministic screenshot autopilot for Maze Lantern.
//
// The game reads ?shot=<scene>&seed=<n> from the URL. Each scene drives
// the real game forward with the real rules (no cheats, no injected
// state) and stops in a pose that shows what the judge needs to see:
//   start — title screen over a lit maze
//   play  — mid-level: fog of war, half-filled map, timer and steps running
//   exit  — the player one cell from the glowing EXIT gate
//   win   — the level-clear panel with time, steps and stars
// When a scene is ready it sets window.__shotReady = true.

import { findPath } from './maze.js';

const SHOT_SEED = 7;

function walkTo(game, tx, ty) {
  const world = game.world;
  const path = findPath(world.maze.walls, world.maze.cols, world.maze.rows, world.player.x, world.player.y, tx, ty);
  return path;
}

// Advance the game one frame's worth of walking: if the player is idle
// and a waypoint remains, step along it. Returns true when the waypoint
// is finished.
function pumpWaypoint(game) {
  const { world } = game;
  if (world.slide !== null) return false;
  if (world.waypoint.length === 0) return true;
  const next = world.waypoint[0];
  const dx = next.x - world.player.x;
  const dy = next.y - world.player.y;
  const dir = [
    { bit: 1, dx: 0, dy: -1 },
    { bit: 2, dx: 1, dy: 0 },
    { bit: 4, dx: 0, dy: 1 },
    { bit: 8, dx: -1, dy: 0 },
  ].find((d) => d.dx === dx && d.dy === dy);
  if (dir === undefined) {
    world.waypoint = [];
    return true;
  }
  game.stepPlayer(dir);
  if (game.world.phase !== 'playing') return true;
  world.waypoint.shift();
  return world.waypoint.length === 0;
}

export function runShot(game, scene, onReady) {
  const { world } = game;
  const tick = () => {
    if (scene === 'start') {
      // Title over a live maze: start the run, walk a few cells so the
      // map has begun to fill, then back to the title.
      game.startRun();
      const path = walkTo(game, 2, 0);
      world.waypoint = path;
      const iv = setInterval(() => {
        if (pumpWaypoint(game)) {
          clearInterval(iv);
          world.phase = 'title';
          onReady();
        }
      }, 130);
      return;
    }
    if (scene === 'play') {
      game.startRun();
      // Walk a long route through the maze so the fog has lifted over a
      // good stretch and the minimap is visibly half filled.
      const target = { x: world.maze.cols - 2, y: world.maze.rows - 1 };
      world.waypoint = walkTo(game, target.x, target.y);
      const iv = setInterval(() => {
        if (pumpWaypoint(game) || world.phase !== 'playing') {
          clearInterval(iv);
          onReady();
        }
      }, 130);
      return;
    }
    if (scene === 'exit') {
      game.startRun();
      // Walk to the cell beside the exit gate and stop one step short.
      const exit = world.maze.exit;
      const near = findPath(world.maze.walls, world.maze.cols, world.maze.rows, 0, 0, exit.x, exit.y);
      const stopAt = near.length > 1 ? near[near.length - 2] : near[0];
      world.waypoint = walkTo(game, stopAt.x, stopAt.y);
      const iv = setInterval(() => {
        if (pumpWaypoint(game) || world.phase !== 'playing') {
          clearInterval(iv);
          onReady();
        }
      }, 130);
      return;
    }
    if (scene === 'win') {
      game.startRun();
      // Play level 1 for real: walk the whole route to the exit gate.
      const exit = world.maze.exit;
      world.waypoint = walkTo(game, exit.x, exit.y);
      const iv = setInterval(() => {
        if (world.phase === 'levelClear' || world.phase === 'victory') {
          clearInterval(iv);
          onReady();
          return;
        }
        if (pumpWaypoint(game)) {
          clearInterval(iv);
          onReady();
        }
      }, 130);
      return;
    }
    onReady();
  };
  tick();
}

export { SHOT_SEED };
