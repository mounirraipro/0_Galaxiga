import { SHIP_SHOP, UPGRADE_SHOP } from '../config/constants.js';

const SAVE_KEY = 'galaxiga-profile-v1';

const createDefaultProfile = () => ({
  points: 0,
  highScore: 0,
  unlockedLevel: 1,
  completedLevels: {},
  selectedShip: 1,
  ownedShips: [1],
  upgrades: Object.fromEntries(UPGRADE_SHOP.map((upgrade) => [upgrade.id, 0]))
});

export function loadProfile() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY));
    const defaults = createDefaultProfile();
    return {
      ...defaults,
      ...parsed,
      ownedShips: Array.from(new Set([1, ...(parsed?.ownedShips || [])])),
      completedLevels: { ...defaults.completedLevels, ...(parsed?.completedLevels || {}) },
      upgrades: { ...defaults.upgrades, ...(parsed?.upgrades || {}) }
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(profile));
  return profile;
}

export function addRunPoints(score, level = 1, stars = 1, reward = score) {
  const profile = loadProfile();
  const earned = Math.max(0, Math.floor(reward));
  const previous = profile.completedLevels[level] || 0;
  profile.points += earned;
  profile.highScore = Math.max(profile.highScore || 0, Math.floor(score));
  profile.completedLevels[level] = Math.max(previous, stars);
  if (stars > 0 && level >= profile.unlockedLevel) profile.unlockedLevel = level + 1;
  saveProfile(profile);
  return { profile, earned };
}

export function buyShip(shipId) {
  const profile = loadProfile();
  const ship = SHIP_SHOP.find((item) => item.id === shipId);
  if (!ship || profile.ownedShips.includes(shipId) || profile.points < ship.price) return { ok: false, profile };

  profile.points -= ship.price;
  profile.ownedShips.push(shipId);
  profile.selectedShip = shipId;
  saveProfile(profile);
  return { ok: true, profile };
}

export function selectShip(shipId) {
  const profile = loadProfile();
  if (!profile.ownedShips.includes(shipId)) return { ok: false, profile };

  profile.selectedShip = shipId;
  saveProfile(profile);
  return { ok: true, profile };
}

export function buyUpgrade(upgradeId) {
  const profile = loadProfile();
  const upgrade = UPGRADE_SHOP.find((item) => item.id === upgradeId);
  const level = profile.upgrades[upgradeId] || 0;
  const price = upgrade?.prices[level];
  if (!upgrade || level >= upgrade.maxLevel || profile.points < price) return { ok: false, profile };

  profile.points -= price;
  profile.upgrades[upgradeId] = level + 1;
  saveProfile(profile);
  return { ok: true, profile };
}
