// Boot and frame loop for Maze Lantern.
//
// One animation frame per tick: drain input, hand actions to the world,
// advance the simulation, draw. The world is exposed as window.__world
// and the game as window.__game so a playtest (or a screenshot run) can
// drive the real game from outside the page.

import { VIEW } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, mazeLayout } from './render.js';
import { runShot, SHOT_SEED } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 100000);
const shotScene = params.get('shot');

const audio = createAudio();
const input = createInput(canvas);
const game = createWorld(seed, audio);

window.__world = game.world;
window.__game = game;
window.__shotReady = false;

let lastNow = performance.now();

function frame(now) {
  const dt = Math.min(100, now - lastNow);
  lastNow = now;

  const actions = input.drainActions();
  game.handleActions(actions);
  game.update(dt, input);

  for (const click of input.drainClicks()) {
    const layout = mazeLayout(game.world.maze);
    const cell = game.cellFromPoint(click.x, click.y, layout.cell, layout.x, layout.y);
    if (cell !== null) {
      audio.unlock();
      game.setWaypoint(cell);
    }
  }

  render(ctx, game.world, audio);
  document.getElementById('status').textContent =
    `Maze Lantern, level ${game.world.levelIndex + 1} of 5, ` +
    `time ${Math.floor(game.world.levelMs / 1000)} seconds, ${game.world.steps} steps, ` +
    `${game.world.shardsTaken} of ${game.world.shards.length} shards, score ${game.world.score}.`;
  requestAnimationFrame(frame);
}

if (shotScene !== null) {
  // Screenshot mode: the autopilot drives the real game to its pose,
  // then the page signals readiness. The seed is fixed per shot so the
  // maze is the same every time.
  runShot(game, shotScene, () => {
    window.__shotReady = true;
  });
}

requestAnimationFrame(frame);
