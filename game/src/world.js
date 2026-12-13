// Game state for Maze Lantern: levels, the lantern-bearer, oil, shards,
// the timer, the step counter, best times and the fog-of-war map.
//
// The run is timed and counted from the moment a level starts. Every step
// costs one point of lantern oil; a wrong turn costs light, and a shard
// refills it. Reaching the glowing gate clears the level. Five levels,
// each a bigger maze, make the full run.

import { LEVELS, OIL, SCORE } from './config.js';
import { generateMaze, canStep, findPath, cellIndex, DIRS } from './maze.js';
import { makeRng, randInt } from './random.js';

const BEST_KEY = 'maze-lantern-best-v1';
const STEP_MS = 115; // smooth slide from one cell to the next
const HELD_REPEAT_MS = 150; // auto-step while a direction is held

const DIR_BY_ACTION = {
  up: DIRS[0],
  right: DIRS[1],
  down: DIRS[2],
  left: DIRS[3],
};

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw === null) return { perLevel: [], totalMs: null };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.perLevel)) return { perLevel: [], totalMs: null };
    return { perLevel: parsed.perLevel, totalMs: parsed.totalMs ?? null };
  } catch {
    return { perLevel: [], totalMs: null };
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Private mode or no storage: best times simply do not persist.
  }
}

export function createWorld(seed, audio) {
  const rng = makeRng(seed);
  const best = loadBest();

  const world = {
    phase: 'title', // title | playing | levelClear | victory | paused
    seed,
    levelIndex: 0,
    maze: null,
    player: { x: 0, y: 0 },
    // Smooth-slide state: from (fx, fy) toward (tx, ty), 0..1 progress.
    slide: null,
    visited: null,
    shards: [],
    shardsTaken: 0,
    oil: 100,
    steps: 0,
    levelMs: 0,
    levelStartAt: 0,
    runMs: 0,
    runLevelTimes: [],
    runSteps: 0,
    score: 0,
    stars: 0,
    levelStars: [],
    waypoint: [],
    lastClear: null,
    best,
    gutterWarned: false,
    time: 0,
  };

  function placeShards(maze, count) {
    const placed = [];
    const tries = count * 40;
    for (let t = 0; t < tries && placed.length < count; t += 1) {
      const x = randInt(rng, 0, maze.cols);
      const y = randInt(rng, 0, maze.rows);
      if ((x === 0 && y === 0) || (x === maze.exit.x && y === maze.exit.y)) continue;
      if (placed.some((s) => s.x === x && s.y === y)) continue;
      // Keep shards off the start corridor so the first steps feel free.
      if (Math.abs(x) + Math.abs(y) < 4) continue;
      placed.push({ x, y, taken: false });
    }
    return placed;
  }

  function loadLevel(index) {
    const def = LEVELS[index];
    const maze = generateMaze(rng, def.cols, def.rows);
    world.maze = maze;
    world.levelIndex = index;
    world.player = { x: maze.start.x, y: maze.start.y };
    world.slide = null;
    world.visited = new Uint8Array(maze.cols * maze.rows);
    world.visited[cellIndex(maze.cols, 0, 0)] = 1;
    world.shards = placeShards(maze, def.shards);
    world.shardsTaken = 0;
    world.oil = def.oil;
    world.steps = 0;
    world.levelMs = 0;
    world.levelStartAt = world.time;
    world.waypoint = [];
    world.gutterWarned = false;
    world.lastClear = null;
  }

  function markVisited(x, y) {
    const maze = world.maze;
    if (maze === null) return;
    world.visited[cellIndex(maze.cols, x, y)] = 1;
  }

  function takeShardAt(x, y) {
    const shard = world.shards.find((s) => !s.taken && s.x === x && s.y === y);
    if (shard === undefined) return;
    shard.taken = true;
    world.shardsTaken += 1;
    world.oil = Math.min(LEVELS[world.levelIndex].oil, world.oil + OIL.shardRefill);
    world.score += SCORE.shard;
    audio.shard();
  }

  function tryStep(dir) {
    const maze = world.maze;
    if (maze === null || world.slide !== null) return false;
    const { x, y } = world.player;
    if (!canStep(maze.walls, maze.cols, x, y, dir)) {
      audio.bump();
      return false;
    }
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    world.slide = { fromX: x, fromY: y, toX: nx, toY: ny, t: 0 };
    world.player = { x: nx, y: ny };
    world.steps += 1;
    world.runSteps += 1;
    world.oil = Math.max(0, world.oil - OIL.drainPerStep);
    markVisited(nx, ny);
    audio.step();
    if (world.oil <= OIL.gutterBelow && !world.gutterWarned) {
      world.gutterWarned = true;
      audio.gutter();
    }
    if (world.oil > OIL.gutterBelow) world.gutterWarned = false;
    takeShardAt(nx, ny);
    if (nx === maze.exit.x && ny === maze.exit.y) {
      finishLevel();
    }
    return true;
  }

  function finishLevel() {
    const def = LEVELS[world.levelIndex];
    const timeMs = world.time - world.levelStartAt;
    world.levelMs = timeMs;
    world.runLevelTimes.push(timeMs);
    const underPar = timeMs <= def.parSeconds * 1000;
    const allShards = world.shardsTaken === world.shards.length;
    const stars = 1 + (underPar ? 1 : 0) + (allShards ? 1 : 0);
    world.stars = stars;
    world.levelStars[world.levelIndex] = stars;
    const parBonus = underPar ? Math.round((def.parSeconds * 1000 - timeMs) / 1000) * SCORE.parBonusPerSecond : 0;
    const oilBonus = Math.round(world.oil) * SCORE.oilBonusPerPoint;
    const gained = SCORE.levelClear + parBonus + oilBonus;
    world.score += gained;
    world.lastClear = {
      level: world.levelIndex,
      name: def.name,
      timeMs,
      steps: world.steps,
      shards: world.shardsTaken,
      shardTotal: world.shards.length,
      stars,
      gained,
      underPar,
      allShards,
      isNewBest: best.perLevel[world.levelIndex] === undefined || timeMs < best.perLevel[world.levelIndex],
    };
    if (world.lastClear.isNewBest) {
      best.perLevel[world.levelIndex] = timeMs;
      saveBest(best);
    }
    audio.levelClear();
    if (world.levelIndex + 1 >= LEVELS.length) {
      const total = world.runLevelTimes.reduce((sum, v) => sum + v, 0);
      world.runMs = total;
      if (best.totalMs === null || total < best.totalMs) {
        best.totalMs = total;
        saveBest(best);
      }
      world.phase = 'victory';
    } else {
      world.phase = 'levelClear';
    }
  }

  function startRun() {
    world.score = 0;
    world.runSteps = 0;
    world.runMs = 0;
    world.runLevelTimes = [];
    world.levelStars = [];
    loadLevel(0);
    world.phase = 'playing';
  }

  function nextLevel() {
    loadLevel(world.levelIndex + 1);
    world.phase = 'playing';
  }

  function restartLevel() {
    loadLevel(world.levelIndex);
    world.phase = 'playing';
  }

  // Clicked point (canvas pixels) -> the maze cell under it, or null.
  function cellFromPoint(px, py, cellSize, offsetX, offsetY) {
    const maze = world.maze;
    if (maze === null) return null;
    const cx = Math.floor((px - offsetX) / cellSize);
    const cy = Math.floor((py - offsetY) / cellSize);
    if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return null;
    return { x: cx, y: cy };
  }

  function setWaypoint(cell) {
    const maze = world.maze;
    if (maze === null || world.phase !== 'playing') return;
    const path = findPath(maze.walls, maze.cols, maze.rows, world.player.x, world.player.y, cell.x, cell.y);
    world.waypoint = path;
  }

  function update(dtMs, input) {
    world.time += dtMs;
    if (world.phase === 'playing') {
      world.levelMs = world.time - world.levelStartAt;
    }
    // Advance the slide; while sliding, no new input is taken.
    if (world.slide !== null) {
      world.slide.t += dtMs / STEP_MS;
      if (world.slide.t >= 1) world.slide = null;
    }
    if (world.phase !== 'playing' || world.slide !== null) return;
    // Waypoint walking beats keys: one step per slide.
    if (world.waypoint.length > 0) {
      const next = world.waypoint[0];
      const dx = next.x - world.player.x;
      const dy = next.y - world.player.y;
      const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
      if (dir !== undefined) {
        if (tryStep(dir)) world.waypoint.shift();
        else world.waypoint = [];
      } else {
        world.waypoint = [];
      }
      return;
    }
    // Held-key repeat: keep walking while a direction is held.
    for (const action of ['up', 'down', 'left', 'right']) {
      if (input.held(action)) {
        if (world.time - (world.lastHeldStep ?? 0) >= HELD_REPEAT_MS) {
          if (tryStep(DIR_BY_ACTION[action])) world.lastHeldStep = world.time;
        }
        return;
      }
    }
  }

  function handleActions(actions) {
    for (const action of actions) {
      if (action === 'mute') {
        audio.setMuted(!audio.isMuted());
        continue;
      }
      if (world.phase === 'title') {
        if (action === 'confirm') {
          audio.unlock();
          startRun();
        }
        continue;
      }
      if (world.phase === 'levelClear') {
        if (action === 'confirm') nextLevel();
        continue;
      }
      if (world.phase === 'victory') {
        if (action === 'confirm') {
          world.phase = 'title';
        }
        continue;
      }
      if (world.phase === 'paused') {
        if (action === 'pause' || action === 'confirm') world.phase = 'playing';
        continue;
      }
      if (action === 'pause') {
        world.phase = 'paused';
        continue;
      }
      if (action === 'restart') {
        restartLevel();
        continue;
      }
      const dir = DIR_BY_ACTION[action];
      if (dir !== undefined) {
        world.waypoint = [];
        tryStep(dir);
      }
    }
  }

  loadLevel(0);
  world.phase = 'title';

  return {
    world,
    update,
    handleActions,
    setWaypoint,
    cellFromPoint,
    startRun,
    nextLevel,
    restartLevel,
    loadLevel,
    stepPlayer: tryStep,
    levels: LEVELS,
  };
}

// Format milliseconds as m:ss.t for the HUD.
export function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
