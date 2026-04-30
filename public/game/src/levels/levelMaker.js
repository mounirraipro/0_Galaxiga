import { ENEMY_TYPES, GAME_W, GAME_H, STAGE_KEYS, STAGE_NAMES } from '../config/constants.js';
import { ECONOMY, galaxyForLevel } from '../config/economy.js';

const PATTERN_POOLS = [
  ['intro', 'vee', 'sweepLeft', 'sweepRight'],
  ['vee', 'sweepLeft', 'sweepRight', 'pincer'],
  ['vee', 'sweepLeft', 'sweepRight', 'pincer', 'loop'],
  ['vee', 'sweepLeft', 'sweepRight', 'pincer', 'loop', 'leaderColumn', 'crossfire']
];

const MECHANIC_UNLOCKS = [
  { id: 'aimedFire', level: 1 },
  { id: 'powerDrops', level: 1 },
  { id: 'sweeps', level: 4 },
  { id: 'leaders', level: 8 },
  { id: 'pincer', level: 12 },
  { id: 'loopers', level: 18 },
  { id: 'bombPressure', level: 25 },
  { id: 'bonusRush', level: 30 },
  { id: 'rockets', level: 35 },
  { id: 'crossfire', level: 45 },
  { id: 'lasers', level: 65 },
  { id: 'carrierBoss', level: 50 },
  { id: 'eliteEscorts', level: 75 },
  { id: 'shieldedVeterans', level: 100 },
  { id: 'ringBursts', level: 125 },
  { id: 'denseBullets', level: 150 },
  { id: 'fullPowerChecks', level: 220 }
];

const ENEMY_PROFILES = {
  1: { role: 'scout', hp: 2, scale: 0.62, body: [42, 42, 21, 21], fireDelay: [1700, 2300], fireChance: 18, speed: 1.05, score: 15 },
  2: { role: 'dart', hp: 2, scale: 0.64, body: [44, 42, 20, 22], fireDelay: [1550, 2200], fireChance: 24, speed: 1.12, score: 18 },
  3: { role: 'interceptor', hp: 3, scale: 0.66, body: [46, 44, 19, 20], fireDelay: [1450, 2100], fireChance: 28, speed: 1.0, score: 22 },
  4: { role: 'insect', hp: 3, scale: 0.68, body: [48, 46, 18, 19], fireDelay: [1500, 2200], fireChance: 20, speed: 0.95, score: 24 },
  5: { role: 'crescent', hp: 3, scale: 0.66, body: [50, 44, 17, 20], fireDelay: [1500, 2150], fireChance: 26, speed: 1.03, score: 24 },
  6: { role: 'bomber', hp: 5, scale: 0.72, body: [50, 52, 17, 16], fireDelay: [1250, 1900], fireChance: 34, speed: 0.78, score: 32 },
  7: { role: 'stealth', hp: 4, scale: 0.7, body: [48, 50, 18, 17], fireDelay: [1300, 1900], fireChance: 30, speed: 0.92, score: 30 },
  8: { role: 'twinpod', hp: 4, scale: 0.72, body: [52, 48, 16, 18], fireDelay: [1200, 1850], fireChance: 32, speed: 0.88, score: 30 },
  9: { role: 'saucer', hp: 4, scale: 0.68, body: [52, 40, 16, 22], fireDelay: [1400, 2100], fireChance: 22, speed: 0.82, score: 28 },
  10: { role: 'needle', hp: 2, scale: 0.6, body: [34, 52, 25, 16], fireDelay: [1600, 2350], fireChance: 18, speed: 1.18, score: 20 },
  11: { role: 'rocket frigate', hp: 5, scale: 0.72, body: [50, 50, 17, 17], fireDelay: [1450, 2050], fireChance: 30, speed: 0.9, score: 34, assetType: 6, tint: 0xffb25c },
  12: { role: 'laser prism', hp: 4, scale: 0.7, body: [48, 48, 18, 18], fireDelay: [1650, 2400], fireChance: 26, speed: 0.84, score: 36, assetType: 8, tint: 0x72f6ff },
  13: { role: 'ring caster', hp: 5, scale: 0.72, body: [52, 44, 16, 20], fireDelay: [1500, 2300], fireChance: 28, speed: 0.86, score: 38, assetType: 9, tint: 0xb778ff },
  14: { role: 'knife swarm', hp: 3, scale: 0.64, body: [36, 52, 24, 16], fireDelay: [1250, 1900], fireChance: 36, speed: 1.24, score: 32, assetType: 10, tint: 0xff6f91 }
};

const SQUAD_DECKS = {
  intro: [[1, 1, 2], [3, 3, 1], [10, 10, 1]],
  vee: [[1, 1, 1, 2, 2], [4, 4, 4, 5, 5], [10, 10, 10, 2, 2]],
  sweepLeft: [[2, 2, 2, 2], [7, 7, 7, 2], [10, 10, 10, 10]],
  sweepRight: [[3, 3, 3, 3], [5, 5, 5, 3], [8, 8, 8, 3]],
  pincer: [[2, 2, 7, 7], [4, 4, 10, 10], [5, 5, 7, 7]],
  loop: [[4, 4, 4, 5], [5, 5, 4, 4], [9, 9, 3, 3]],
  leaderColumn: [[6, 1, 1, 1], [8, 3, 3, 3], [9, 10, 10, 10]],
  crossfire: [[7, 2, 8, 3], [10, 4, 10, 5], [8, 6, 7, 6]],
  rocketLine: [[11, 2, 11, 6], [11, 8, 6, 11], [14, 11, 2, 14]],
  laserGate: [[12, 3, 12, 8], [12, 5, 7, 12], [13, 12, 4, 12]],
  ringBloom: [[13, 4, 13, 5], [13, 9, 6, 13], [12, 13, 7, 13]]
};

export function createCampaignLevels(count = ECONOMY.maxLevel) {
  return Array.from({ length: count }, (_unused, index) => createLevelPlan(index + 1));
}

export function createLevelPlan(level = 1) {
  const sector = clampLevel(level);
  const rng = createSeededRng(0x9e3779b1 + sector * 2654435761);
  const galaxy = galaxyForLevel(sector);
  const difficulty = Math.min(1, (sector - 1) / 220);
  const stageIndex = galaxy.index % STAGE_KEYS.length;
  const mechanics = mechanicsForLevel(sector);
  const waveCount = waveCountForLevel(sector);
  const bossLevel = true;
  const bonusLevel = sector % 10 === 3 || sector % 10 === 7;
  const wavePatterns = buildWavePatternList(waveCount, sector, mechanics, bonusLevel, bossLevel, rng);
  const waves = wavePatterns.map((pattern, index) => buildWave({
    pattern,
    index,
    sector,
    difficulty,
    rng,
    mechanics,
    bonusWave: bonusLevel && (index === 2 || index === 6),
    bossWave: bossLevel && index === waveCount - 1
  }));

  return {
    id: sector,
    title: `SECTOR ${sector}`,
    galaxyIndex: galaxy.index,
    galaxyName: galaxy.name,
    stageKey: STAGE_KEYS[stageIndex],
    stageName: STAGE_NAMES[stageIndex],
    difficulty,
    mechanics,
    waveCount,
    waves
  };
}

export function getEnemyProfile(type) {
  const id = clamp(Math.floor(type || 1), 1, ENEMY_TYPES);
  const base = ENEMY_PROFILES[((id - 1) % 14) + 1] || ENEMY_PROFILES[1];
  const family = Math.floor((id - 1) / 10);
  const tier = Math.floor((id - 1) / 25);
  return {
    ...base,
    hp: base.hp + Math.floor(family / 2) + tier,
    scale: clamp(base.scale + tier * 0.025, 0.58, 0.82),
    body: [54, 54, 15, 15],
    fireDelay: [
      Math.max(780, base.fireDelay[0] - family * 35),
      Math.max(1120, base.fireDelay[1] - family * 42)
    ],
    fireChance: clamp(base.fireChance + family * 2, 16, 48),
    speed: clamp(base.speed + (id % 5) * 0.015 - tier * 0.02, 0.72, 1.24),
    score: base.score + family * 4 + tier * 10,
    assetType: id,
    tint: undefined
  };
}

export function getWavePoint(config, progress) {
  if (config.path === 'boss') return getBossWavePoint(config, progress);
  if (config.formation) return getFormationWavePoint(config, progress);
  const t = clamp(progress, 0, 1);
  return getEntryWavePoint(config, t);
}

function getEntryWavePoint(config, progress) {
  const t = clamp(progress, 0, 1);
  const smooth = 0.5 - Math.cos(t * Math.PI) * 0.5;
  const slot = config.slot || 0;
  const dir = config.dir || 1;
  const path = config.path || 'vee';

  if (path === 'intro') {
    return { x: 240 + slot * 66 + Math.sin(t * Math.PI * 3) * 24, y: 26 + t * 390 };
  }

  if (path === 'sweep') {
    const startX = dir > 0 ? -70 : GAME_W + 70;
    const endX = dir > 0 ? GAME_W + 85 : -85;
    const yBase = 92 + slot * 42;
    return {
      x: lerp(startX, endX, smooth),
      y: yBase + Math.sin(t * Math.PI) * 170 + t * 170
    };
  }

  if (path === 'pincer') {
    const startX = dir > 0 ? -54 : GAME_W + 54;
    const meetX = 240 + dir * (36 + slot * 5);
    const exitX = dir > 0 ? GAME_W + 88 : -88;
    return {
      x: t < 0.55 ? lerp(startX, meetX, t / 0.55) : lerp(meetX, exitX, (t - 0.55) / 0.45),
      y: 92 + Math.sin(t * Math.PI * 1.4) * 70 + t * 470 + slot * 8
    };
  }

  if (path === 'loop') {
    const centerX = dir > 0 ? 145 : 335;
    const radius = 72 + slot * 5;
    const angle = -Math.PI * 0.7 + t * Math.PI * 1.95;
    return {
      x: centerX + Math.cos(angle) * radius * dir + Math.sin(t * Math.PI) * 38 * dir,
      y: -36 + t * 610 + Math.sin(angle) * 80
    };
  }

  if (path === 'leaderColumn') {
    const x = 240 + Math.sin(t * Math.PI * 2.25) * (slot === 0 ? 24 : 74);
    return { x: x + (slot - 2) * 16, y: -54 + t * 620 - slot * 44 };
  }

  if (path === 'crossfire') {
    const startX = dir > 0 ? -60 : GAME_W + 60;
    const endX = dir > 0 ? GAME_W + 65 : -65;
    return {
      x: lerp(startX, endX, smooth),
      y: 84 + t * 430 + Math.sin(t * Math.PI * 2 + slot) * 54 + slot * 14
    };
  }

  if (path === 'rocketLine') {
    return {
      x: GAME_W / 2 + slot * 64 + Math.sin(t * Math.PI * 2.4 + slot) * 30,
      y: -50 + t * 590 + Math.abs(slot) * 18
    };
  }

  if (path === 'laserGate') {
    return {
      x: 82 + ((slot + 3 + 6) % 6) * 64 + Math.sin(t * Math.PI * 1.5) * 18,
      y: -58 + t * 470 + Math.sin(t * Math.PI * 3 + slot) * 38
    };
  }

  if (path === 'ringBloom') {
    const centerX = GAME_W / 2 + Math.sin(t * Math.PI * 1.7) * 88;
    return {
      x: centerX + slot * 46 + Math.sin(t * Math.PI * 3 + slot) * 22,
      y: -42 + t * 560 + Math.cos(t * Math.PI * 2 + slot) * 34
    };
  }

  if (path === 'boss') {
    return {
      x: GAME_W / 2 + slot * 74 + Math.sin(t * Math.PI * 5 + slot * 0.8) * (slot === 0 ? 70 : 42),
      y: t < 0.25 ? lerp(-110 - Math.abs(slot) * 30, 118 + Math.abs(slot) * 24, t / 0.25) : 118 + Math.abs(slot) * 24 + Math.sin(t * Math.PI * 4) * 22
    };
  }

  const laneX = 240 + slot * 72;
  return {
    x: laneX + Math.sin(t * Math.PI * 2 + slot * 0.55) * (34 + Math.abs(slot) * 9),
    y: -42 + t * 585 + Math.abs(slot) * 34
  };
}

function getFormationWavePoint(config, t) {
  const formationX = config.formationX || GAME_W / 2;
  const formationY = config.formationY || 150;
  const entryEnd = 0.30;
  const maneuverEnd = 0.56;
  const settleEnd = 0.72;
  const slot = config.slot || 0;
  const dir = config.dir || 1;
  const phase = config.formationPhase || 0;
  const start = getFormationEntryStart(config);
  const maneuver = getFormationManeuverPoint(config);
  const approach = {
    x: formationX + Math.sin(phase) * 34,
    y: formationY + 42 + Math.cos(phase * 0.7) * 12
  };

  if (t < entryEnd) {
    const p = t / entryEnd;
    return {
      x: lerp(start.x, maneuver.x, easeOutCubic(p)) + Math.sin(p * Math.PI * 2 + phase) * 16,
      y: lerp(start.y, maneuver.y, easeOutCubic(p))
    };
  }

  if (t < maneuverEnd) {
    const p = (t - entryEnd) / (maneuverEnd - entryEnd);
    const loop = Math.sin(p * Math.PI);
    return {
      x: lerp(maneuver.x, approach.x, p) + loop * 64 * dir,
      y: lerp(maneuver.y, approach.y, p) - loop * (54 + Math.abs(slot) * 5)
    };
  }

  if (t < settleEnd) {
    const p = (t - maneuverEnd) / (settleEnd - maneuverEnd);
    return {
      x: lerp(approach.x, formationX, easeOutBack(p)),
      y: lerp(approach.y, formationY, easeOutCubic(p))
    };
  }

  const fightSeconds = (t - settleEnd) * (config.duration || 6);
  const idleX = formationX + Math.sin(fightSeconds * 1.7 + phase) * 9;
  const idleY = formationY + Math.cos(fightSeconds * 1.35 + phase) * 5;
  if (config.passive || config.bonusCarrier) return { x: idleX, y: idleY };

  const divePeriod = config.divePeriod || 5.7;
  const diveWindow = ((fightSeconds + (config.fightOffset || 0)) % divePeriod) / divePeriod;
  if (diveWindow < 0.34) {
    const p = diveWindow / 0.34;
    const style = config.diveStyle || 'swoop';
    if (style === 'straightDive') {
      return { x: idleX + Math.sin(p * Math.PI * 2 + phase) * 22, y: idleY + Math.sin(p * Math.PI) * 190 };
    }
    if (style === 'sideHook') {
      return { x: idleX + Math.sin(p * Math.PI) * 118 * dir, y: idleY + Math.sin(p * Math.PI) * 150 };
    }
    if (style === 'loopDive') {
      const angle = -Math.PI / 2 + p * Math.PI * 2;
      return {
        x: idleX + Math.cos(angle) * 62 * dir + Math.sin(p * Math.PI) * 72 * dir,
        y: idleY + 64 + Math.sin(angle) * 70
      };
    }
    if (style === 'bottomAmbush') {
      return {
        x: idleX + Math.sin(p * Math.PI * 2 + phase) * 54,
        y: idleY + Math.sin(p * Math.PI) * 225
      };
    }
    return {
      x: idleX + Math.sin(p * Math.PI * 1.8) * 86 * dir,
      y: idleY + Math.sin(p * Math.PI) * 170
    };
  }

  return { x: idleX, y: idleY };
}

function getFormationEntryStart(config) {
  const slot = config.slot || 0;
  const dir = config.dir || 1;
  if (config.warningEdge === 'left') return { x: -82 - Math.abs(slot) * 12, y: 180 + Math.abs(slot) * 28 };
  if (config.warningEdge === 'right') return { x: GAME_W + 82 + Math.abs(slot) * 12, y: 180 + Math.abs(slot) * 28 };
  if (config.warningEdge === 'bottom') return { x: GAME_W / 2 + slot * 48, y: GAME_H + 88 };
  return { x: (config.formationX || GAME_W / 2) + slot * 34 + dir * 18, y: -88 - Math.abs(slot) * 20 };
}

function getFormationManeuverPoint(config) {
  const slot = config.slot || 0;
  const dir = config.dir || 1;
  const x = clamp((config.formationX || GAME_W / 2) + dir * (88 + Math.abs(slot) * 8), 72, GAME_W - 72);
  return { x, y: 270 + (Math.abs(slot) % 3) * 24 };
}

function getBossWavePoint(config, progress) {
  const t = Math.max(0, progress);
  const slot = config.slot || 0;
  const targetY = config.eliteBoss ? 112 : 164 + Math.abs(slot) * 26;
  const targetX = GAME_W / 2 + slot * 86;
  if (t < 0.34) {
    const p = t / 0.34;
    return {
      x: lerp(GAME_W / 2 + slot * 52, targetX, easeOutCubic(p)),
      y: lerp(-128 - Math.abs(slot) * 28, targetY, easeOutBack(p))
    };
  }
  const age = (t - 0.34) * (config.duration || 9);
  return {
    x: targetX + Math.sin(age * (config.eliteBoss ? 0.72 : 1.1) + slot) * (config.eliteBoss ? 62 : 34),
    y: targetY + Math.sin(age * 1.35 + slot * 1.7) * (config.eliteBoss ? 18 : 12)
  };
}

function buildWave({ pattern, index, sector, difficulty, rng, mechanics, bonusWave, bossWave }) {
  if (bossWave) {
    return buildBossWave(sector, difficulty, mechanics);
  }

  const forcedPattern = pattern === 'sweepLeft' || pattern === 'sweepRight' ? 'sweep' : pattern;
  const waveType = waveTypeForPattern(pattern, bonusWave);
  const dir = pattern === 'sweepRight' ? -1 : 1;
  const squadTypes = getSquadTypes(pattern, sector + index);
  const count = countForPattern(pattern, sector, difficulty, bonusWave);
  const veteran = mechanics.includes('shieldedVeterans') && sector % 4 === index % 4;
  const passive = sector < 4 || bonusWave;
  const spawns = [];
  const groupSize = count >= 30 ? 8 : count >= 22 ? 6 : 5;

  for (let i = 0; i < count; i++) {
    const slot = slotForPattern(pattern, count, i);
    const leader = mechanics.includes('leaders') && !bonusWave && (pattern === 'leaderColumn' ? i === 0 : i === Math.floor(count / 2) && sector > 20);
    const hpBoost = Math.floor(difficulty * (leader ? 5 : 3)) + (veteran && i % 2 === 0 ? 2 : 0);
    const type = squadTypes[i % squadTypes.length];
    const formation = formationPoint(pattern, count, i, index, sector);
    const groupId = Math.floor(i / groupSize);
    const warningEdge = chooseWarningEdge(pattern, sector, i);
    spawns.push({
      waveId: `wave-${index + 1}`,
      waveType,
      groupId,
      delay: groupId * 820 + (i % groupSize) * delayForPattern(pattern, difficulty),
      type,
      path: forcedPattern,
      entryPathId: entryPathIdForPattern(pattern, warningEdge, i),
      dir: pattern === 'pincer' || pattern === 'loop' || pattern === 'crossfire' ? (i % 2 === 0 ? 1 : -1) : dir,
      slot,
      duration: durationForPattern(pattern, difficulty),
      hp: Math.max(2, getEnemyProfile(type).hp + hpBoost + (leader ? 3 : 0)),
      leader,
      formation: waveType !== 'swarm',
      formationX: formation.x,
      formationY: formation.y,
      formationPhase: (index + 1) * 0.7 + i * 1.13,
      fightOffset: i * 0.8 + index * 0.35,
      divePeriod: 5.4 + (i % 3) * 0.55,
      diveStyle: chooseDiveStyle(pattern, type, i, mechanics),
      warningEdge,
      warningLeadMs: warningEdge === 'bottom' ? 900 : 720,
      passive,
      bonusCarrier: bonusWave,
      fireRateScale: mechanics.includes('denseBullets') ? 0.78 : mechanics.includes('bombPressure') ? 0.9 : 1,
      bulletSpread: mechanics.includes('crossfire') && pattern === 'crossfire' ? 14 : 0,
      attackMode: chooseAttackMode({ type, pattern, sector, mechanics, leader, bonusWave })
    });
  }

  return {
    id: `wave-${index + 1}`,
    type: waveType,
    pattern,
    delayAfterMs: Math.round(4100 + count * 210 + difficulty * 1200),
    bonusWave,
    spawns
  };
}

function buildBossWave(sector, difficulty, mechanics) {
  const bossHp = Math.round(18 + Math.min(55, sector * 0.42) + difficulty * 34);
  const escortHp = Math.round(5 + difficulty * 8);
  const heavyBoss = sector % 10 === 0 || mechanics.includes('carrierBoss');
  const poolBase = enemyPoolBaseForLevel(sector);
  const spawns = [
    {
      delay: 0,
      type: poolBase + (heavyBoss ? 25 : 19),
      path: 'boss',
      slot: 0,
      duration: 9.5 + difficulty * 2.5,
      hp: bossHp,
      eliteBoss: true,
      bossCube: true,
      fireRateScale: mechanics.includes('denseBullets') ? 0.72 : 0.86,
      bulletSpread: heavyBoss ? 12 : 6,
      attackMode: mechanics.includes('ringBursts') ? 'bossRing' : heavyBoss ? 'bossBarrage' : 'spread'
    }
  ];

  const escortCount = mechanics.includes('eliteEscorts') ? 4 : heavyBoss ? 3 : 2;
  for (let i = 0; i < escortCount; i++) {
    spawns.push({
      delay: 760 + i * 360,
      type: poolBase + (i % 2 === 0 ? 21 : 17),
      path: 'boss',
      slot: i % 2 === 0 ? -1 - Math.floor(i / 2) * 0.35 : 1 + Math.floor(i / 2) * 0.35,
      duration: 8.8 + difficulty,
      hp: escortHp,
      leader: true,
      fireRateScale: mechanics.includes('denseBullets') ? 0.82 : 1,
      attackMode: i % 2 === 0 && mechanics.includes('rockets') ? 'rocket' : 'spread'
    });
  }

  return {
    id: 'boss',
    type: 'boss',
    pattern: heavyBoss ? 'carrierBoss' : 'boss',
    delayAfterMs: Math.round(7800 + difficulty * 2200),
    bossWave: true,
    spawns
  };
}

function waveTypeForPattern(pattern, bonusWave) {
  if (bonusWave) return 'swarm';
  if (pattern === 'leaderColumn' || pattern === 'laserGate' || pattern === 'rocketLine') return 'elite';
  return 'formation';
}

function entryPathIdForPattern(pattern, warningEdge, index) {
  if (warningEdge === 'bottom') return 'bottom_up_sweep';
  if (warningEdge === 'left' || warningEdge === 'right') return pattern === 'crossfire' ? 'dual_side_cross' : 'side_entry_arc';
  if (pattern === 'loop' || pattern === 'ringBloom') return index % 2 === 0 ? 'top_spiral_left' : 'top_spiral_right';
  if (pattern === 'pincer') return 'zig_zag_descent';
  return 'top_center_arc';
}

function buildWavePatternList(count, sector, mechanics, bonusLevel, bossLevel, rng) {
  const tier = sector < 12 ? 0 : sector < 30 ? 1 : sector < 60 ? 2 : 3;
  const basePool = [...PATTERN_POOLS[tier]];
  if (mechanics.includes('rockets')) basePool.push('rocketLine');
  if (mechanics.includes('lasers')) basePool.push('laserGate');
  if (mechanics.includes('ringBursts')) basePool.push('ringBloom');
  const pool = basePool.filter((pattern) => {
    if (pattern === 'pincer') return mechanics.includes('pincer');
    if (pattern === 'loop') return mechanics.includes('loopers');
    if (pattern === 'leaderColumn') return mechanics.includes('leaders');
    if (pattern === 'crossfire') return mechanics.includes('crossfire');
    if (pattern === 'rocketLine') return mechanics.includes('rockets');
    if (pattern === 'laserGate') return mechanics.includes('lasers');
    if (pattern === 'ringBloom') return mechanics.includes('ringBursts');
    return true;
  });
  const patterns = [];
  let sweepCount = 0;
  const maxSweepWaves = sector < 30 ? 1 : 2;
  for (let i = 0; i < count; i++) {
    if (bossLevel && i === count - 1) patterns.push('boss');
    else if (i === 0 && sector < 6) patterns.push('intro');
    else if (sector <= 3) patterns.push(i % 3 === 2 ? 'vee' : 'intro');
    else if (bonusLevel && (i === 2 || i === 6)) patterns.push('vee');
    else if (i < 2) patterns.push(pool.find((item) => item === 'vee' || item === 'intro') || 'vee');
    else {
      let next = pool[Math.floor(rng() * pool.length)] || 'vee';
      if ((next === 'sweepLeft' || next === 'sweepRight') && sweepCount >= maxSweepWaves) {
        next = pool.find((item) => item !== 'sweepLeft' && item !== 'sweepRight') || 'vee';
      }
      if (next === 'sweepLeft' || next === 'sweepRight') sweepCount++;
      patterns.push(next);
    }
  }
  return patterns;
}

function mechanicsForLevel(level) {
  return MECHANIC_UNLOCKS.filter((mechanic) => level >= mechanic.level).map((mechanic) => mechanic.id);
}

function waveCountForLevel(level) {
  if (level <= 1) return 5;
  if (level === 2) return 7;
  if (level === 3) return 9;
  return 10;
}

function getSquadTypes(pattern, waveLevel) {
  const familyBase = enemyPoolBaseForLevel(waveLevel);
  const offset = patternOffset(pattern) + Math.floor(waveLevel / 4);
  return Array.from({ length: 25 }, (_unused, index) => {
    return familyBase + ((offset + index * 7) % 25) + 1;
  });
}

function enemyPoolBaseForLevel(level) {
  return Math.min(ENEMY_TYPES - 25, Math.floor((Math.max(1, level) - 1) / 10));
}

function patternOffset(pattern) {
  return {
    intro: 0,
    vee: 1,
    sweepLeft: 2,
    sweepRight: 3,
    pincer: 4,
    loop: 5,
    leaderColumn: 6,
    crossfire: 7,
    rocketLine: 8,
    laserGate: 9,
    ringBloom: 5
  }[pattern] || 0;
}

function countForPattern(pattern, sector, difficulty, bonusWave) {
  const campaignBonus = sector < 4 ? 0 : sector < 12 ? 4 : sector < 30 ? 7 : sector < 90 ? 10 : 12;
  const scalingBonus = Math.floor(difficulty * 8);
  if (bonusWave) return 28 + Math.floor(difficulty * 8);
  if (pattern === 'intro') return 18 + Math.min(6, campaignBonus);
  if (pattern === 'leaderColumn') return 22 + Math.min(8, campaignBonus) + Math.floor(scalingBonus / 2);
  if (pattern === 'sweepLeft' || pattern === 'sweepRight') return 24 + Math.min(8, campaignBonus) + Math.floor(scalingBonus / 2);
  if (pattern === 'pincer' || pattern === 'loop') return 26 + Math.min(10, campaignBonus) + scalingBonus;
  if (pattern === 'rocketLine' || pattern === 'laserGate' || pattern === 'ringBloom') return 24 + Math.min(9, campaignBonus) + scalingBonus;
  if (pattern === 'crossfire') return 28 + Math.min(9, campaignBonus) + scalingBonus;
  return 24 + campaignBonus + scalingBonus;
}

function slotForPattern(pattern, count, index) {
  if (pattern === 'intro') return [-1, 0, 1][index] || 0;
  if (pattern === 'leaderColumn') return index;
  if (pattern === 'pincer' || pattern === 'loop' || pattern === 'crossfire') return index - Math.floor(count / 2);
  if (count === 3) return [-1, 0, 1][index];
  if (count === 4) return [-1.5, -0.5, 0.5, 1.5][index];
  if (count === 5) return [-2, -1, 0, 1, 2][index];
  return -2.5 + index;
}

function delayForPattern(pattern, difficulty) {
  const base = {
    intro: 420,
    vee: 130,
    sweepLeft: 190,
    sweepRight: 190,
    pincer: 260,
    loop: 300,
    leaderColumn: 320,
    crossfire: 230,
    rocketLine: 260,
    laserGate: 360,
    ringBloom: 300
  }[pattern] || 180;
  return Math.max(90, Math.round(base - difficulty * 55));
}

function durationForPattern(pattern, difficulty) {
  const base = {
    intro: 7.2,
    vee: 6.3,
    sweepLeft: 5.7,
    sweepRight: 5.7,
    pincer: 5.4,
    loop: 6.2,
    leaderColumn: 6.4,
    crossfire: 5.8,
    rocketLine: 6.1,
    laserGate: 6.8,
    ringBloom: 6.3
  }[pattern] || 6;
  return Math.max(4.2, base - difficulty * 0.9);
}

function chooseAttackMode({ type, pattern, sector, mechanics, leader, bonusWave }) {
  if (bonusWave) return 'none';
  if (leader && mechanics.includes('lasers') && sector % 3 === 0) return 'laser';
  if (leader && mechanics.includes('rockets')) return 'rocket';
  if (type === 11) return mechanics.includes('rockets') ? 'rocket' : 'aimed';
  if (type === 12) return mechanics.includes('lasers') ? 'laser' : 'spread';
  if (type === 13) return mechanics.includes('ringBursts') ? 'ring' : 'spread';
  if (type === 14) return 'spread';
  if (pattern === 'crossfire') return 'crossfire';
  if (pattern === 'rocketLine') return 'rocket';
  if (pattern === 'laserGate') return 'laser';
  if (pattern === 'ringBloom') return 'ring';
  if (mechanics.includes('denseBullets') && sector % 4 === 0) return 'spread';
  return 'aimed';
}

function formationPoint(pattern, count, index, waveIndex, sector) {
  const grid = gridSlot(count, index);
  const col = grid.col - (grid.cols - 1) / 2;
  const row = grid.row;
  const colSpacing = grid.cols >= 8 ? 48 : grid.cols >= 7 ? 54 : 60;
  const rowSpacing = 42;
  const baseY = 82 + (waveIndex % 2) * 5;
  return {
    x: GAME_W / 2 + col * colSpacing,
    y: baseY + row * rowSpacing
  };
}

function gridSlot(count, index) {
  const cols = count <= 6 ? count : count <= 18 ? 6 : count <= 32 ? 7 : 8;
  const rows = Math.ceil(count / cols);
  const row = Math.floor(index / cols);
  const col = index % cols;
  const lastRowCount = count - (rows - 1) * cols;
  if (row === rows - 1 && lastRowCount > 0 && lastRowCount < cols) {
    return {
      cols,
      row,
      col: col + (cols - lastRowCount) / 2
    };
  }
  return { cols, row, col };
}

function chooseDiveStyle(pattern, type, index, mechanics) {
  if (pattern === 'loop' || pattern === 'ringBloom') return 'loopDive';
  if (pattern === 'pincer' || pattern === 'crossfire') return 'sideHook';
  if (pattern === 'laserGate') return 'straightDive';
  if (mechanics.includes('rockets') && type === 11) return 'bottomAmbush';
  if (index % 4 === 0) return 'straightDive';
  return 'swoop';
}

function chooseWarningEdge(pattern, sector, index) {
  if (sector < 8) return 'top';
  if (pattern === 'sweepLeft') return 'left';
  if (pattern === 'sweepRight') return 'right';
  if (pattern === 'rocketLine' && index % 3 === 0) return 'bottom';
  if (pattern === 'crossfire') return index % 2 === 0 ? 'left' : 'right';
  return 'top';
}

function clampLevel(level) {
  return clamp(Math.floor(level || 1), 1, ECONOMY.maxLevel);
}

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(start, end, t) {
  return start + (end - start) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
