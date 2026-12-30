// All balance numbers live here.
export const START_MONEY = 250;
export const BASE_HP = 1000;
export const PLAYER_HP = 100;
export const MAX_CREW = 6;
export const MAX_ACTIVE = 40; // zombies alive at once; the rest queue up

export const WEAPONS = {
  pistol:  { name: 'Sidearm',        cost: 0,    dmg: 26, rate: 4.5, mag: 12, reload: 1.2, spread: 0.006, pellets: 1, range: 70, kick: 0.012, note: 'Reliable. It never leaves your side.' },
  smg:     { name: 'Sunset SMG',     cost: 350,  dmg: 17, rate: 12,  mag: 32, reload: 1.7, spread: 0.022, pellets: 1, range: 55, kick: 0.008, note: 'Fast and forgiving up close.' },
  shotgun: { name: 'Pump Shotgun',   cost: 550,  dmg: 17, rate: 1.4, mag: 6,  reload: 2.3, spread: 0.055, pellets: 9, range: 26, kick: 0.045, note: 'Clears a gateway in one pull.' },
  rifle:   { name: 'Canyon Rifle',   cost: 1100, dmg: 36, rate: 8,   mag: 30, reload: 1.9, spread: 0.010, pellets: 1, range: 90, kick: 0.012, note: 'Accurate at every distance.' },
  lmg:     { name: 'Mulholland LMG', cost: 2400, dmg: 40, rate: 11,  mag: 90, reload: 3.6, spread: 0.020, pellets: 1, range: 80, kick: 0.011, note: 'Ninety rounds. Slow to reload.' },
};
export const WEAPON_ORDER = Object.keys(WEAPONS);
export const WEAPON_MAX_LEVEL = 5;
export const weaponDamage = (id, lvl) => WEAPONS[id].dmg * (1 + 0.25 * (lvl - 1));
export const weaponUpgradeCost = (id, lvl) => Math.round((150 + WEAPONS[id].cost * 0.35) * lvl / 10) * 10;

// index 0 is level 1
export const BUILD = {
  wall:   { name: 'Wall',   levels: [{ label: 'Timber', cost: 60, hp: 220 }, { label: 'Concrete', cost: 130, hp: 560 }, { label: 'Steel', cost: 280, hp: 1300 }] },
  gate:   { name: 'Gate',   levels: [{ label: 'Iron', cost: 90, hp: 280 }, { label: 'Reinforced', cost: 180, hp: 700 }, { label: 'Armored', cost: 360, hp: 1600 }] },
  turret: { name: 'Turret', levels: [
    { label: 'Mk I',   cost: 260, hp: 200, dmg: 11, rate: 3,   range: 24 },
    { label: 'Mk II',  cost: 380, hp: 320, dmg: 17, rate: 4,   range: 28 },
    { label: 'Mk III', cost: 700, hp: 500, dmg: 26, rate: 5.5, range: 32 }] },
};

export const ZOMBIES = {
  walker: { hp: 60,   speed: 1.7, dmg: 9,  pay: 10,  scale: 1 },
  runner: { hp: 42,   speed: 3.7, dmg: 7,  pay: 15,  scale: 0.95 },
  brute:  { hp: 330,  speed: 1.35, dmg: 26, pay: 60,  scale: 1.45 },
  titan:  { hp: 1500, speed: 1.2, dmg: 55, pay: 300, scale: 2.1 },
};

const LANES = ['South', 'East', 'West', 'North'];
export function waveInfo(n) {
  const total = Math.round(6 + n * 2.4);
  const titans = n % 10 === 0 ? Math.ceil(n / 20) : 0;
  const brutes = n >= 5 ? Math.min(Math.floor((n - 3) / 2), Math.floor(total * 0.2)) : 0;
  const runners = n >= 3 ? Math.floor(total * Math.min(0.45, 0.08 * (n - 1))) : 0;
  return {
    total,
    mix: { titan: titans, brute: brutes, runner: runners, walker: total - titans - brutes - runners },
    hpMul: 1 + 0.07 * (n - 1) + 0.004 * (n - 1) ** 2,
    dmgMul: 1 + 0.035 * (n - 1),
    speedMul: Math.min(1.45, 1 + 0.018 * (n - 1)),
    interval: Math.max(0.45, 1.9 - n * 0.07),
    lanes: LANES.slice(0, n < 3 ? 1 : n < 5 ? 2 : n < 7 ? 3 : 4),
    bonus: 60 + n * 20,
  };
}

export const CREW_JOBS = [
  { job: 'Off-duty LAPD officer', gun: 'Service pistol', dmg: 22, rate: 2.2, acc: 0.85, range: 32, hp: 110 },
  { job: 'Stunt double',          gun: 'Machine pistol', dmg: 11, rate: 5,   acc: 0.65, range: 26, hp: 120 },
  { job: 'Rideshare driver',      gun: 'Snub revolver',  dmg: 30, rate: 1.3, acc: 0.7,  range: 28, hp: 90 },
  { job: 'Lifeguard',             gun: 'Flare carbine',  dmg: 26, rate: 1.6, acc: 0.75, range: 30, hp: 110 },
  { job: 'Screenwriter',          gun: 'Old revolver',   dmg: 24, rate: 1.4, acc: 0.6,  range: 28, hp: 80 },
  { job: 'Canyon park ranger',    gun: 'Hunting rifle',  dmg: 62, rate: 0.8, acc: 0.92, range: 44, hp: 100 },
  { job: 'Personal trainer',      gun: 'Pump shotgun',   dmg: 46, rate: 1,   acc: 0.75, range: 20, hp: 140 },
  { job: 'Movie armorer',         gun: 'Assault rifle',  dmg: 19, rate: 4.5, acc: 0.78, range: 34, hp: 100 },
];
export const CREW_NAMES = ['Marisol', 'Dex', 'Priya', 'Tomas', 'Juno', 'Kenji', 'Alma', 'Rocco', 'Bea', 'Hakeem', 'Lupe', 'Vince', 'Nari', 'Oscar', 'Frankie', 'Sol', 'Imani', 'Gus', 'Coco', 'Arlo'];
