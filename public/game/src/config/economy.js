export const ECONOMY = {
  maxLevel: 1000,
  levelsPerGalaxy: 100,
  visibleLevelCount: 10,
  baseLevelReward: 95,
  firstClearBonus: 0.72,
  replayRewardRate: 0.42,
  rewardSlope: 0.045,
  rewardPower: 1.18,
  galaxyRewardStep: 0.16,
  upgradeInflation: 1.62,
  upgradeQuadratic: 0.34,
  levelUnlockBuffer: 1
};

export const GALAXY_NAMES = [
  'Orion Wake',
  'Vela Rift',
  'Cygnus Halo',
  'Astra Forge',
  'Nadir Veil',
  'Helix Crown',
  'Draco Reach',
  'Eon Spiral',
  'Nova Expanse',
  'Omega Dark'
];

export function galaxyForLevel(level) {
  const clamped = Phaser.Math.Clamp(Math.max(1, Math.floor(level)), 1, ECONOMY.maxLevel);
  const index = Math.floor((clamped - 1) / ECONOMY.levelsPerGalaxy);
  const start = index * ECONOMY.levelsPerGalaxy + 1;
  const end = Math.min(ECONOMY.maxLevel, start + ECONOMY.levelsPerGalaxy - 1);
  return {
    index,
    name: GALAXY_NAMES[index] || `Galaxy ${index + 1}`,
    start,
    end,
    label: `GALAXY ${index + 1}: ${GALAXY_NAMES[index] || `Sector Band ${index + 1}`}`
  };
}

export function levelReward(level, stars = 1, firstClear = true) {
  const stage = Math.max(1, level);
  const galaxy = galaxyForLevel(stage);
  const starMultiplier = 0.72 + Phaser.Math.Clamp(stars, 1, 3) * 0.18;
  const campaignGrowth = Math.pow(1 + (stage - 1) * ECONOMY.rewardSlope, ECONOMY.rewardPower);
  const galaxyPrestige = 1 + galaxy.index * ECONOMY.galaxyRewardStep;
  const curve = ECONOMY.baseLevelReward * campaignGrowth * galaxyPrestige;
  const clearMultiplier = firstClear ? 1 + ECONOMY.firstClearBonus : ECONOMY.replayRewardRate;
  return roundToFive(curve * starMultiplier * clearMultiplier);
}

export function upgradePrice(basePrice, level) {
  const step = Math.max(0, level);
  const geometric = basePrice * Math.pow(ECONOMY.upgradeInflation, step);
  const masteryTax = 1 + ECONOMY.upgradeQuadratic * step * step;
  return roundToFive(geometric * masteryTax);
}

export function shipPrice(index) {
  if (index <= 1) return 0;
  const curve = 260 * Math.pow(index, 1.82) + 115 * index;
  return roundToFive(curve);
}

export function visibleLevelWindow(unlockedLevel, scrollLevel = unlockedLevel) {
  const count = ECONOMY.visibleLevelCount;
  const anchor = Phaser.Math.Clamp(Math.round(scrollLevel), 1, ECONOMY.maxLevel);
  const idealStart = anchor - Math.floor(count * 0.45);
  const start = Phaser.Math.Clamp(idealStart, 1, ECONOMY.maxLevel - count + 1);
  return Array.from({ length: count }, (_, index) => start + index);
}

export function starsForScore(score, level) {
  const expected = 180 + level * 65 + Math.pow(level, 1.32) * 34;
  if (score >= expected * 1.55) return 3;
  if (score >= expected) return 2;
  return 1;
}

function roundToFive(value) {
  return Math.max(5, Math.round(value / 5) * 5);
}
