// LUMEN REEF — tuning. Every number the reef balances on lives here, so a
// wave, a hazard or the Surge can be retuned without touching the logic.
export const VIEW = { width: 960, height: 640 };
export const STEP = 1 / 60;
export const BEST_KEY = 'lumen-reef-best-v2';

export const PLAYER = {
  radius: 14,
  accel: 1650,
  maxSpeed: 335,
  drag: 2.8,
  dashSpeed: 820,
  dashTime: 0.2,
  dashCooldown: 1.0,
  dashInvuln: 0.45,
  startLives: 3,
  spawnInvuln: 1.6,
};

export const PLANKTON = {
  radius: 9,
  baseScore: 10,
  goldenScore: 50,
  comboWindow: 3.0,
  comboMax: 8,
  quotaBase: 8,
  quotaPerWave: 2,
};

export const GRAZE = { radius: 32, score: 25, surge: 12 };

export const SURGE = {
  max: 100,
  eatCharge: 6,
  flashStun: 3.0,
  doubleSeconds: 8,
};

export const HAZARD = {
  urchinRadius: 20,
  jellyRadius: 22,
  eelRadius: 16,
  eelSpeed: 100,
  eelTurn: 2.6,
  mawRadius: 48,
  mawLurkSeconds: 1.6,
  mawLureSeconds: 2.4,
  mawChargeSpeed: 460,
  mawStunSeconds: 2.2,
};

export const POWERUP = {
  radius: 13,
  magnetSeconds: 6,
  inkSeconds: 5,
  dropEveryWave: 2,
};

export const WAVES = {
  bossEvery: 5,
  urchinsBase: 3,
  jelliesBase: 1,
  eelsBase: 0,
};

// The reef's current: one push per wave, drawn as drifting arrows, felt by
// everything that swims. It rotates through the compass each wave.
export const CURRENTS = [
  { x: 26, y: 0, name: 'EAST CURRENT' },
  { x: 0, y: 20, name: 'SINKING CURRENT' },
  { x: -26, y: 0, name: 'WEST CURRENT' },
  { x: 0, y: -20, name: 'RISING CURRENT' },
  { x: 18, y: 14, name: 'CROSS CURRENT' },
];

export const COLORS = {
  deep: '#04101d',
  reef: '#0a2436',
  glow: '#7fe7ff',
  coral: '#ff7a6b',
  gold: '#ffd166',
  violet: '#b388ff',
  maw: '#ff5d8f',
  surge: '#9dff6e',
};
