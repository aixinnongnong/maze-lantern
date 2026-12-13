// All canvas drawing for Maze Lantern: the maze, the lantern light and
// fog of war, the player, the glowing exit gate, shards, the HUD (timer,
// steps, oil, score), the minimap that fills as you explore, and every
// screen (title, level clear, victory, paused).
//
// The maze is drawn cell by cell. A cell the player has never visited is
// darkness; a visited cell stays dimly visible; the cells inside the
// lantern's radius are fully lit. That is the map filling as you go.

import { VIEW, PALETTE, OIL, LEVELS } from './config.js';
import { cellIndex, NORTH, EAST, SOUTH, WEST } from './maze.js';
import { formatTime } from './world.js';

const PANEL_WIDTH = 216;
const MAZE_PAD = 28;

export function mazeLayout(maze) {
  const areaW = VIEW.width - PANEL_WIDTH - MAZE_PAD * 2;
  const areaH = VIEW.height - VIEW.hudHeight - MAZE_PAD * 2;
  const cell = Math.max(10, Math.floor(Math.min(areaW / maze.cols, areaH / maze.rows)));
  const w = cell * maze.cols;
  const h = cell * maze.rows;
  const x = MAZE_PAD + (areaW - w) / 2;
  const y = VIEW.hudHeight + MAZE_PAD + (areaH - h) / 2;
  return { cell, x, y, w, h };
}

function lightRadiusCells(world) {
  return world.oil <= OIL.gutterBelow ? OIL.gutterRadius : OIL.lightRadius;
}

function cellDistance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function playerPixel(world, layout) {
  let px = world.player.x;
  let py = world.player.y;
  if (world.slide !== null) {
    const s = world.slide;
    const t = Math.min(1, s.t);
    const eased = t * t * (3 - 2 * t);
    px = s.fromX + (s.toX - s.fromX) * eased;
    py = s.fromY + (s.toY - s.fromY) * eased;
  }
  return {
    x: layout.x + (px + 0.5) * layout.cell,
    y: layout.y + (py + 0.5) * layout.cell,
  };
}

function drawMazeFloor(ctx, world, layout) {
  const maze = world.maze;
  const radius = lightRadiusCells(world);
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = world.visited[cellIndex(maze.cols, x, y)] === 1;
      const near = cellDistance(x, y, world.player.x, world.player.y) <= radius;
      const px = layout.x + x * layout.cell;
      const py = layout.y + y * layout.cell;
      if (!seen && !near) {
        ctx.fillStyle = PALETTE.floorUnseen;
      } else if (near) {
        ctx.fillStyle = PALETTE.floor;
      } else {
        ctx.fillStyle = PALETTE.floorSeen;
      }
      ctx.fillRect(px + 1, py + 1, layout.cell - 2, layout.cell - 2);
    }
  }
}

function drawMazeWalls(ctx, world, layout) {
  const maze = world.maze;
  const radius = lightRadiusCells(world);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = world.visited[cellIndex(maze.cols, x, y)] === 1;
      const near = cellDistance(x, y, world.player.x, world.player.y) <= radius + 0.5;
      if (!seen && !near) continue;
      const open = maze.walls[cellIndex(maze.cols, x, y)];
      const px = layout.x + x * layout.cell;
      const py = layout.y + y * layout.cell;
      const c = layout.cell;
      ctx.strokeStyle = near ? PALETTE.wallTop : PALETTE.wall;
      ctx.lineWidth = Math.max(2, Math.round(c * 0.09));
      ctx.beginPath();
      if (!(open & NORTH)) {
        ctx.moveTo(px, py);
        ctx.lineTo(px + c, py);
      }
      if (!(open & EAST)) {
        ctx.moveTo(px + c, py);
        ctx.lineTo(px + c, py + c);
      }
      if (!(open & SOUTH)) {
        ctx.moveTo(px, py + c);
        ctx.lineTo(px + c, py + c);
      }
      if (!(open & WEST)) {
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + c);
      }
      ctx.stroke();
    }
  }
}

function drawExitGate(ctx, world, layout, time) {
  const maze = world.maze;
  const exit = maze.exit;
  const seen = world.visited[cellIndex(maze.cols, exit.x, exit.y)] === 1;
  const near = cellDistance(exit.x, exit.y, world.player.x, world.player.y) <= lightRadiusCells(world) + 1;
  if (!seen && !near) return;
  const cx = layout.x + (exit.x + 0.5) * layout.cell;
  const cy = layout.y + (exit.y + 0.5) * layout.cell;
  const pulse = 0.75 + 0.25 * Math.sin(time / 260);
  const r = layout.cell * 0.34 * pulse;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, layout.cell * 1.1);
  glow.addColorStop(0, 'rgba(124, 242, 199, 0.55)');
  glow.addColorStop(1, 'rgba(124, 242, 199, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - layout.cell * 1.1, cy - layout.cell * 1.1, layout.cell * 2.2, layout.cell * 2.2);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exitGlow;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#06281d';
  ctx.font = `bold ${Math.max(12, Math.round(layout.cell * 0.42))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy + 1);
}

function drawShards(ctx, world, layout, time) {
  const radius = lightRadiusCells(world);
  for (const shard of world.shards) {
    if (shard.taken) continue;
    const seen = world.visited[cellIndex(world.maze.cols, shard.x, shard.y)] === 1;
    const near = cellDistance(shard.x, shard.y, world.player.x, world.player.y) <= radius;
    if (!seen && !near) continue;
    const cx = layout.x + (shard.x + 0.5) * layout.cell;
    const cy = layout.y + (shard.y + 0.5) * layout.cell + Math.sin(time / 300 + shard.x) * 2;
    const r = layout.cell * 0.2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, layout.cell * 0.7);
    glow.addColorStop(0, 'rgba(255, 159, 67, 0.5)');
    glow.addColorStop(1, 'rgba(255, 159, 67, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - layout.cell * 0.7, cy - layout.cell * 0.7, layout.cell * 1.4, layout.cell * 1.4);
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.7, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.7, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shardGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, layout, time) {
  const pos = playerPixel(world, layout);
  const bob = Math.sin(time / 240) * 1.5;
  const flicker = 0.9 + 0.1 * Math.sin(time / 90) * Math.sin(time / 47);
  const haloR = layout.cell * 1.15 * flicker;
  const halo = ctx.createRadialGradient(pos.x, pos.y + bob, 2, pos.x, pos.y + bob, haloR);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.5)');
  halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pos.x - haloR, pos.y + bob - haloR, haloR * 2, haloR * 2);
  // Cloak.
  ctx.fillStyle = '#2c355e';
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y + bob - layout.cell * 0.26);
  ctx.lineTo(pos.x + layout.cell * 0.2, pos.y + bob + layout.cell * 0.24);
  ctx.lineTo(pos.x - layout.cell * 0.2, pos.y + bob + layout.cell * 0.24);
  ctx.closePath();
  ctx.fill();
  // Lantern.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(pos.x + layout.cell * 0.22, pos.y + bob - layout.cell * 0.05, layout.cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(pos.x + layout.cell * 0.22, pos.y + bob - layout.cell * 0.05, layout.cell * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawDarkness(ctx, world, layout) {
  const pos = playerPixel(world, layout);
  const radiusPx = lightRadiusCells(world) * layout.cell * 1.35;
  const dark = ctx.createRadialGradient(pos.x, pos.y, radiusPx * 0.35, pos.x, pos.y, radiusPx * 2.1);
  dark.addColorStop(0, 'rgba(4, 6, 16, 0)');
  dark.addColorStop(0.55, 'rgba(4, 6, 16, 0.55)');
  dark.addColorStop(1, 'rgba(4, 6, 16, 0.94)');
  ctx.fillStyle = dark;
  ctx.fillRect(layout.x - 4, layout.y - 4, layout.w + 8, layout.h + 8);
}

function drawHud(ctx, world, audio) {
  const def = LEVELS[world.levelIndex];
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.hudHeight - 0.5);
  ctx.lineTo(VIEW.width, VIEW.hudHeight - 0.5);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('🏮 MAZE LANTERN', 20, 24);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '13px sans-serif';
  ctx.fillText(`Level ${world.levelIndex + 1}/5 · ${def.name} · par ${def.parSeconds}s`, 20, 48);

  const midX = 560;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(formatTime(world.levelMs), midX, 26);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText('TIME', midX, 50);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Steps ${world.steps}`, 700, 26);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText(`run ${world.runSteps}`, 700, 48);

  const shardText = `◆ ${world.shardsTaken}/${world.shards.length}`;
  ctx.fillStyle = PALETTE.shard;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(shardText, 830, 26);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText('lantern shards', 830, 48);

  // Oil bar.
  const barX = 980;
  const barY = 16;
  const barW = 130;
  ctx.fillStyle = '#10142a';
  ctx.fillRect(barX, barY, barW, 14);
  const oilFrac = Math.max(0, world.oil / def.oil);
  ctx.fillStyle = oilFrac > 0.25 ? PALETTE.gold : PALETTE.danger;
  ctx.fillRect(barX, barY, barW * oilFrac, 14);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW, 14);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText(world.oil <= OIL.gutterBelow ? 'OIL LOW — find a shard!' : 'lantern oil', barX, 48);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Score ${world.score}`, VIEW.width - 20, 26);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '12px sans-serif';
  const best = world.best.perLevel[world.levelIndex];
  ctx.fillText(best === undefined ? 'best —' : `best ${formatTime(best)}`, VIEW.width - 20, 48);
  ctx.textAlign = 'left';
  void audio;
}

function drawMinimap(ctx, world) {
  const maze = world.maze;
  const panelX = VIEW.width - PANEL_WIDTH + 16;
  const panelY = VIEW.hudHeight + 30;
  const size = VIEW.minimapSize;
  const cellW = size / maze.cols;
  const cellH = size / maze.rows;

  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(panelX - 8, panelY - 8, size + 16, size + 56);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.strokeRect(panelX - 8.5, panelY - 8.5, size + 16, size + 56);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you explore', panelX, panelY - 14);

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = world.visited[cellIndex(maze.cols, x, y)] === 1;
      ctx.fillStyle = seen ? '#4d5a94' : '#0a0d1d';
      ctx.fillRect(panelX + x * cellW + 0.5, panelY + y * cellH + 0.5, Math.max(1, cellW - 1), Math.max(1, cellH - 1));
    }
  }
  // Exit on the map once the player has seen its cell.
  const exitSeen = world.visited[cellIndex(maze.cols, maze.exit.x, maze.exit.y)] === 1;
  if (exitSeen) {
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(
      panelX + maze.exit.x * cellW - 1,
      panelY + maze.exit.y * cellH - 1,
      cellW + 2,
      cellH + 2,
    );
  }
  for (const shard of world.shards) {
    if (shard.taken) continue;
    const seen = world.visited[cellIndex(maze.cols, shard.x, shard.y)] === 1;
    if (!seen) continue;
    ctx.fillStyle = PALETTE.shard;
    ctx.fillRect(panelX + shard.x * cellW, panelY + shard.y * cellH, Math.max(2, cellW), Math.max(2, cellH));
  }
  // Player dot: small, with a dark rim so it reads as one cell.
  const dotR = Math.max(2.5, cellW * 0.32);
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(
    panelX + (world.player.x + 0.5) * cellW,
    panelY + (world.player.y + 0.5) * cellH,
    dotR,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.strokeStyle = '#0b0e1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(
    panelX + (world.player.x + 0.5) * cellW,
    panelY + (world.player.y + 0.5) * cellH,
    dotR,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  // Help text under the map.
  const helpY = panelY + size + 34;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '13px sans-serif';
  const lines = [
    'Move: arrows / WASD',
    'Click a cell: walk there',
    'R: restart level',
    'M: mute · Esc: pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, panelX, helpY + i * 20));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Reach the green EXIT gate.', panelX, helpY + lines.length * 20 + 8);
}

function drawPanel(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(7, 9, 18, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  return { x, y, w, h };
}

function drawTitle(ctx, world) {
  const p = drawPanel(ctx, 640, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('🏮 MAZE LANTERN', VIEW.width / 2, p.y + 84);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px sans-serif';
  ctx.fillText('Five mazes. One small light. Find the way out.', VIEW.width / 2, p.y + 128);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '16px sans-serif';
  const lines = [
    'Carry your lantern through the dark — the map fills in only where you have walked.',
    'Every step burns oil. Lantern shards refill it. A wrong turn costs light.',
    '',
    'Move: Arrow keys or WASD · Click a cell to walk there',
    'R: restart level · M: mute · Esc: pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, p.y + 176 + i * 28));
  ctx.fillStyle = PALETTE.exit;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press Enter to begin', VIEW.width / 2, p.y + 176 + lines.length * 28 + 18);
  if (world.best.totalMs !== null) {
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = '15px sans-serif';
    ctx.fillText(`Your best full run: ${formatTime(world.best.totalMs)}`, VIEW.width / 2, p.y + 176 + lines.length * 28 + 52);
  }
  ctx.textAlign = 'left';
}

function drawLevelClear(ctx, world) {
  const c = world.lastClear;
  if (c === null) return;
  const p = drawPanel(ctx, 560, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('Level clear!', VIEW.width / 2, p.y + 70);
  ctx.fillStyle = PALETTE.exit;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('★'.repeat(c.stars) + '☆'.repeat(3 - c.stars), VIEW.width / 2, p.y + 118);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px sans-serif';
  ctx.fillText(`${c.name} — Level ${c.level + 1} of 5`, VIEW.width / 2, p.y + 158);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '18px sans-serif';
  const lines = [
    `Time  ${formatTime(c.timeMs)}${c.underPar ? '  (under par!)' : `  (par ${LEVELS[c.level].parSeconds}s)`}`,
    `Steps  ${c.steps}`,
    `Lantern shards  ${c.shards}/${c.shardTotal}${c.allShards ? '  (all found!)' : ''}`,
    `Score  +${c.gained}   ·   Total ${world.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, p.y + 198 + i * 32));
  if (c.isNewBest) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('★ New best time for this level! ★', VIEW.width / 2, p.y + 198 + lines.length * 32 + 8);
  }
  ctx.fillStyle = PALETTE.exit;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press Enter for the next level', VIEW.width / 2, p.y + 372);
  ctx.textAlign = 'left';
}

function drawVictory(ctx, world) {
  const totalMs = world.runLevelTimes.reduce((a, b) => a + b, 0);
  const p = drawPanel(ctx, 620, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('🏮 You lit the deep!', VIEW.width / 2, p.y + 76);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px sans-serif';
  ctx.fillText('All five mazes cleared. The lantern never went out.', VIEW.width / 2, p.y + 118);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '19px sans-serif';
  const lines = [
    `Total time  ${formatTime(totalMs)}`,
    `Total steps  ${world.runSteps}`,
    `Stars  ${'★'.repeat(world.levelStars.reduce((a, b) => a + b, 0))} / 15`,
    `Final score  ${world.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, p.y + 168 + i * 34));
  if (world.best.totalMs !== null) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '18px sans-serif';
    ctx.fillText(`Best full run: ${formatTime(world.best.totalMs)}`, VIEW.width / 2, p.y + 168 + lines.length * 34 + 10);
  }
  ctx.fillStyle = PALETTE.exit;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press Enter to return to the title', VIEW.width / 2, p.y + 400);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  const p = drawPanel(ctx, 420, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('Paused', VIEW.width / 2, p.y + 78);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '17px sans-serif';
  ctx.fillText('Esc or Enter to keep going', VIEW.width / 2, p.y + 122);
  ctx.textAlign = 'left';
}

export function render(ctx, world, audio) {
  const time = world.time;
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const layout = mazeLayout(world.maze);
  drawMazeFloor(ctx, world, layout);
  drawMazeWalls(ctx, world, layout);
  drawExitGate(ctx, world, layout, time);
  drawShards(ctx, world, layout, time);
  drawPlayer(ctx, world, layout, time);
  drawDarkness(ctx, world, layout);
  drawHud(ctx, world, audio);
  drawMinimap(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  else if (world.phase === 'levelClear') drawLevelClear(ctx, world);
  else if (world.phase === 'victory') drawVictory(ctx, world);
  else if (world.phase === 'paused') drawPaused(ctx);
  return layout;
}
