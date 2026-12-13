// All tuning for Maze Lantern in one place: level sizes, oil, shards,
// timing, palette and the canvas layout. Nothing else reads magic numbers.

export const VIEW = {
  width: 1280,
  height: 800,
  hudHeight: 64,
  minimapSize: 168,
  minimapPad: 16,
};

export const LEVELS = [
  { name: 'Ember Court', cols: 9, rows: 9, shards: 3, parSeconds: 45, oil: 100 },
  { name: 'Candle Halls', cols: 13, rows: 11, shards: 4, parSeconds: 75, oil: 110 },
  { name: 'Wickwood', cols: 17, rows: 13, shards: 5, parSeconds: 110, oil: 120 },
  { name: 'The Long Dark', cols: 21, rows: 15, shards: 6, parSeconds: 150, oil: 130 },
  { name: 'Lantern Deep', cols: 25, rows: 17, shards: 7, parSeconds: 200, oil: 140 },
];

// Oil drains a little with every step; a wrong turn costs light. A shard
// refills oil and adds score. When oil hits zero the lantern gutters and
// the light radius shrinks to a flicker until a shard is found.
export const OIL = {
  drainPerStep: 1,
  shardRefill: 34,
  gutterBelow: 25,
  lightRadius: 3.2, // in cells, full light
  gutterRadius: 1.6, // in cells, when oil is low
  fogRadius: 5, // visited cells stay dimly visible this far out
};

export const SCORE = {
  shard: 150,
  levelClear: 500,
  parBonusPerSecond: 10,
  oilBonusPerPoint: 2,
};

export const PALETTE = {
  page: '#0b0e1a',
  floor: '#1d2338',
  floorSeen: '#161b2c',
  floorUnseen: '#070912',
  wall: '#3a4470',
  wallEdge: '#565f9e',
  wallTop: '#6b76b8',
  player: '#ffd166',
  playerCore: '#fff3c4',
  exit: '#7cf2c7',
  exitGlow: '#2dd4a7',
  shard: '#ff9f43',
  shardGlow: '#ffc46b',
  text: '#f2ead8',
  dimText: '#9aa3c7',
  gold: '#ffd166',
  danger: '#ff6b6b',
  panel: 'rgba(10, 13, 28, 0.82)',
  panelBorder: '#3a4470',
};

export const AUDIO = {
  stepHz: 220,
  bumpHz: 90,
  shardHz: 880,
  exitHz: 660,
  winHz: 523,
};
