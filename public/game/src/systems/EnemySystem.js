import { ENEMY_TYPES, GAME_AUDIO, GAME_W, GAME_H } from '../config/constants.js';
import { getEnemyProfile, getWavePoint } from '../levels/levelMaker.js';

export function createEnemy(scene, config = {}) {
  const type = Phaser.Math.Clamp(config.type || Phaser.Math.Between(1, ENEMY_TYPES), 1, ENEMY_TYPES);
  const profile = getEnemyProfile(type);
  const assetType = Phaser.Math.Clamp(profile.assetType || type, 1, ENEMY_TYPES);
  const key = `enemy_${assetType}`;
  const start = getWavePoint(config, 0);
  const enemy = config.bossCube
    ? scene.add.rectangle(start.x, start.y, 92, 92, 0x183056, 0.95)
    : scene.physics.add.image(start.x, start.y, key);

  if (config.bossCube) {
    enemy.setStrokeStyle(4, 0xffd15c, 0.9);
    scene.physics.add.existing(enemy);
  }

  enemy.setDepth(8);
  enemy.setAlpha(0.12);
  enemy.setAngle(0);
  if (!config.bossCube) {
    enemy.setScale(config.eliteBoss ? profile.scale * 1.55 : config.leader ? profile.scale * 1.18 : profile.scale);
  }

  enemy.setData({
    asset: key,
    profile,
    boss: !!config.eliteBoss,
    bossCube: !!config.bossCube,
    hp: config.hp || profile.hp,
    maxHp: config.hp || profile.hp,
    bossPhase: 1,
    leader: !!config.leader,
    phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    serial: scene.enemySerial++,
    waveConfig: config,
    age: 0,
    duration: (config.duration || 5) / profile.speed,
    prevX: start.x,
    prevY: start.y,
    shootCooldown: config.passive ? 99999 : config.leader ? 1150 : Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1]),
    bonusCarrier: !!config.bonusCarrier,
    scoreScale: config.bonusCarrier ? 1.35 : config.leader ? 1.18 : 1,
    attackMode: config.attackMode || 'aimed'
  });

  enemy.body.setVelocity(0, 0);
  enemy.body.setSize(
    config.bossCube ? 88 : config.eliteBoss ? profile.body[0] + 14 : config.leader ? profile.body[0] + 8 : profile.body[0],
    config.bossCube ? 88 : config.eliteBoss ? profile.body[1] + 14 : config.leader ? profile.body[1] + 8 : profile.body[1]
  );
  if (!config.bossCube) enemy.body.setOffset(profile.body[2], profile.body[3]);

  scene.enemies.add(enemy);
  scene.enemySpawned++;
  if (config.eliteBoss) createBossHud(scene, enemy);

  scene.tweens.add({
    targets: enemy,
    alpha: 1,
    duration: 220,
    ease: 'Quad.easeOut'
  });

  return enemy;
}

export function scheduleWaveEnemy(scene, delay, config) {
  const offAxis = config.warningEdge && config.warningEdge !== 'top';
  const warningLead = config.warningLeadMs || (offAxis ? 720 : 420);
  const spawnDelay = delay + warningLead;
  scene.pendingWaveSpawns++;
  scene.time.delayedCall(Math.max(0, spawnDelay - warningLead), () => showSpawnWarning(scene, warningLead, config));
  scene.time.delayedCall(spawnDelay, () => {
    scene.pendingWaveSpawns = Math.max(0, scene.pendingWaveSpawns - 1);
    if (scene.clearingStage || scene.runFinished) return;
    createEnemy(scene, config);
  });
}

export function showSpawnWarning(scene, delay, config) {
  const edge = config.warningEdge || 'top';
  const slot = config.slot || 0;
  const x = edge === 'left'
    ? 22
    : edge === 'right'
      ? GAME_W - 22
      : Phaser.Math.Clamp(config.formationX || GAME_W / 2 + slot * 44, 28, GAME_W - 28);
  const y = edge === 'bottom' ? GAME_H - 28 : edge === 'top' ? 34 : 118 + Math.abs(slot) * 34;
  const color = edge === 'top' ? 0xffd15c : 0xff3d5e;
  const marker = scene.add.triangle(x, y, -10, -8, 10, -8, 0, 12, color, 0.84).setDepth(38);
  marker.setAngle(edge === 'left' ? 90 : edge === 'right' ? -90 : edge === 'bottom' ? 180 : 0);
  marker.setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: marker,
    alpha: 0.18,
    scale: edge === 'top' ? 1.1 : 1.35,
    yoyo: true,
    repeat: edge === 'top' ? 3 : 5,
    duration: Math.max(80, Math.min(140, delay / 6)),
    onComplete: () => marker.destroy()
  });
}

export function launchWave(scene, index = scene.waveIndex) {
  const wave = scene.levelPlan?.waves[index];
  if (!wave) return false;
  scene.activeWave = wave;
  scene.activeWaveStartedAt = scene.time.now;
  scene.nextDiveAt = scene.time.now + 1800;
  scene.nextBossAddAt = 0;

  if (wave.bossWave) {
    startBossWarning(scene, wave);
    scene.nextWaveAt = wave.delayAfterMs + 2200;
    return true;
  }

  if (wave.bonusWave) scene.flashText('BONUS RUSH');
  wave.spawns.forEach((spawn) => scheduleWaveEnemy(scene, spawn.delay, spawn));
  scene.nextWaveAt = wave.delayAfterMs;
  return true;
}

export function startBossWarning(scene, wave) {
  scene.enemyBullets.getChildren().forEach((bullet) => bullet.destroy());
  scene.pickups.getChildren().forEach((pickup) => pickup.destroy());
  scene.flashText('BOSS APPROACHING');
  scene.cameras.main.flash(260, 120, 64, 32, false);
  scene.time.delayedCall(1850, () => {
    if (scene.clearingStage || scene.runFinished || scene.activeWave !== wave) return;
    scene.flashText(wave.pattern === 'carrierBoss' ? 'CARRIER BOSS' : 'ACE BOSS');
    scene.nextBossAddAt = scene.time.now + 5600;
    wave.spawns.forEach((spawn) => scheduleWaveEnemy(scene, spawn.delay, spawn));
  });
}

export function updateEnemies(scene, time, delta) {
  const dt = delta / 1000;
  updateFormationDiveScheduler(scene, time);
  updateBossAddSpawner(scene, time);

  scene.enemies.getChildren().forEach((enemy) => {
    if (!enemy || !enemy.active) return;

    const config = enemy.getData('waveConfig') || {};
    const duration = enemy.getData('duration') || 5;
    const age = enemy.getData('age') || 0;
    const progress = age / duration;
    const next = enemyNextPoint(scene, enemy, time, dt);
    const boss = enemy.getData('boss');

    enemy.setData('prevX', next.x);
    enemy.setData('prevY', next.y);
    enemy.x = next.x;
    enemy.y = next.y;
    enemy.setAngle(0);
    scene.syncBody(enemy);
    if (enemy.getData('bossCube')) updateBossCubeVisual(enemy, time);

    let shootCooldown = (enemy.getData('shootCooldown') || 999) - delta;
    if (enemy.y > 70 && enemy.y < GAME_H - 80 && shootCooldown <= 0) {
      const profile = enemy.getData('profile') || { fireChance: 25, fireDelay: [1400, 2200] };
      if (boss) {
        fireEnemyAttack(scene, enemy, config);
        shootCooldown = 660 * (config.fireRateScale || 1);
      } else if (config.leader || Phaser.Math.Between(0, 100) < profile.fireChance) {
        fireEnemyAttack(scene, enemy, config);
        shootCooldown = (config.leader ? 1200 : Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1])) * (config.fireRateScale || 1);
      } else {
        shootCooldown = Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1]) * (config.fireRateScale || 1);
      }
    }
    enemy.setData('shootCooldown', shootCooldown);

    if (!config.formation && !boss && (progress > 1.04 || enemy.y > GAME_H + 110 || enemy.x < -120 || enemy.x > GAME_W + 120)) {
      enemy.destroy();
    }
  });
}

function updateBossCubeVisual(enemy, time) {
  const pulse = 0.5 + Math.sin(time * 0.007 + (enemy.getData('serial') || 0)) * 0.5;
  const r = Math.round(24 + (104 - 24) * pulse);
  const g = Math.round(48 + (244 - 48) * pulse);
  const b = Math.round(86 + (255 - 86) * pulse);
  enemy.setFillStyle(Phaser.Display.Color.GetColor(r, g, b), 0.95);
  enemy.setStrokeStyle(4, 0xffd15c, 0.7 + pulse * 0.3);
}

export function hitEnemy(scene, bullet, enemy) {
  if (enemy.y < 38) {
    bullet.destroy();
    return;
  }
  bullet.destroy();
  damageEnemy(scene, enemy, 1, enemy.getData('boss') ? 0xff435f : 0x8ff7ff);
}

export function damageAllEnemiesWithBomb(scene) {
  scene.enemyBullets.getChildren().forEach((bullet) => bullet.destroy());
  scene.enemies.getChildren().forEach((enemy) => {
    if (!enemy || !enemy.active) return;
    damageEnemy(scene, enemy, enemy.getData('boss') ? 8 : 4, 0xffe66d, { skipHud: true });
  });
  scene.updateHud();
  scene.checkLevelClear();
}

export function damageEnemy(scene, enemy, amount = 1, sparkColor = 0x8ff7ff, options = {}) {
  if (!enemy || !enemy.active) return;
  if (enemy.getData('invulnerableUntil') && scene.time.now < enemy.getData('invulnerableUntil')) return;

  const hp = (enemy.getData('hp') || 1) - amount;
  enemy.setData('hp', hp);
  flashEnemyHit(scene, enemy);
  if (enemy.getData('boss')) handleBossPhase(scene, enemy);
  scene.spawnHitSpark(enemy.x, enemy.y, sparkColor);

  if (hp <= 0) {
    killEnemy(scene, enemy);
    if (!options.skipHud) {
      scene.updateHud();
      scene.checkLevelClear();
    }
  }
}

function flashEnemyHit(scene, enemy) {
  if (enemy.getData('bossCube')) return;
  const targetAlpha = enemy.getData('diving') ? 0.82 : 0.68;
  enemy.setAlpha(targetAlpha);
  scene.time.delayedCall(55, () => {
    if (enemy.active) enemy.setAlpha(1);
  });
}

export function killEnemy(scene, enemy) {
  if (!enemy || !enemy.active) return;
  GAME_AUDIO.play('explosion', 70);
  const profile = enemy.getData('profile') || { score: 25 };
  scene.score += enemy.getData('boss') ? 300 : Math.round(profile.score * (enemy.getData('scoreScale') || 1));
  scene.upgrade = Phaser.Math.Clamp(scene.baseUpgrade + Math.floor(scene.score / 320), 1, 3);
  maybeDropPickup(scene, enemy);
  if (enemy.getData('boss')) {
    clearBossHud(scene);
    scene.cameras.main.shake(360, 0.008);
  }
  enemy.destroy();
}

export function maybeDropPickup(scene, enemy) {
  const roll = Phaser.Math.Between(1, 100);
  let kind = null;

  if (enemy.getData('boss')) kind = 'pickup_full';
  else if (enemy.getData('bonusCarrier')) kind = roll <= 68 ? 'medal_gold' : 'medal_silver';
  else if (roll <= 8) kind = 'pickup_power';
  else if (roll <= 11) kind = 'pickup_bomb';
  else if (roll <= 20) kind = roll % 2 === 0 ? 'medal_gold' : 'medal_silver';

  if (!kind) return;

  const pickup = scene.physics.add.image(enemy.x, enemy.y, kind);
  pickup.setDepth(12);
  pickup.setScale(kind.startsWith('medal') ? 0.34 : 0.32);
  pickup.setData('kind', kind);
  pickup.setData('vy', kind.startsWith('medal') ? 92 : 72);
  pickup.setData('bob', Phaser.Math.FloatBetween(0, Math.PI * 2));
  pickup.body.setSize(42, 42);
  pickup.body.setVelocity(0, 0);
  scene.pickups.add(pickup);
}

export function fireEnemyAttack(scene, enemy, config = {}) {
  const bossPhase = enemy.getData('boss') ? (enemy.getData('bossPhase') || 1) : 0;
  let mode = config.attackMode || enemy.getData('attackMode') || 'aimed';
  if (bossPhase === 2 && mode === 'spread') mode = 'bossBarrage';
  if (bossPhase === 3 && (mode === 'spread' || mode === 'bossBarrage')) mode = 'bossRing';
  if (mode === 'none') return;

  if (mode === 'spread') {
    fireSpreadEnemyBullets(scene, enemy, [-16, 0, 16], 225);
  } else if (mode === 'crossfire') {
    fireSpreadEnemyBullets(scene, enemy, [-26, -10, 10, 26], 230);
  } else if (mode === 'rocket') {
    fireRocket(scene, enemy);
  } else if (mode === 'laser') {
    fireLaser(scene, enemy);
  } else if (mode === 'ring') {
    fireRing(scene, enemy, 6, 185);
  } else if (mode === 'bossRing') {
    fireSpreadEnemyBullets(scene, enemy, [-20, 0, 20], 235, { kind: 'orb', color: 0x70f4ff, radius: 5.5 });
    fireRing(scene, enemy, 10, 172);
  } else if (mode === 'bossBarrage') {
    fireSpreadEnemyBullets(scene, enemy, [-28, -14, 0, 14, 28], 250, { kind: 'orb', color: 0xffd15c, radius: 5.5 });
    fireRocket(scene, enemy, -24);
    fireRocket(scene, enemy, 24);
  } else {
    fireAimedEnemyBullet(scene, enemy, config.leader ? 255 : 225, Phaser.Math.Between(-8, 8));
  }
}

function fireAimedEnemyBullet(scene, enemy, speed = 235, spread = 0) {
  if (!enemy || !enemy.active || !scene.player.active) return;
  const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, scene.player.x, scene.player.y) + Phaser.Math.DegToRad(spread);
  fireEnemyBullet(scene, enemy, Math.cos(angle) * speed, Math.sin(angle) * speed);
}

function fireSpreadEnemyBullets(scene, enemy, spreads, speed, options = null) {
  spreads.forEach((spread) => {
    if (!enemy || !enemy.active || !scene.player.active) return;
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, scene.player.x, scene.player.y) + Phaser.Math.DegToRad(spread);
    fireEnemyBullet(scene, enemy, Math.cos(angle) * speed, Math.sin(angle) * speed, options || {});
  });
}

function fireRing(scene, enemy, count = 8, speed = 180) {
  if (!enemy || !enemy.active) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.PI / 2 + (i - (count - 1) / 2) * (Math.PI / Math.max(5, count));
    fireEnemyBullet(scene, enemy, Math.cos(angle) * speed, Math.sin(angle) * speed, {
      kind: 'orb',
      color: 0xb778ff,
      radius: 4.5
    });
  }
}

function fireRocket(scene, enemy, xOffset = 0) {
  if (!enemy || !enemy.active || !scene.player.active) return;
  const angle = Phaser.Math.Angle.Between(enemy.x + xOffset, enemy.y, scene.player.x, scene.player.y);
  fireEnemyBullet(scene, enemy, Math.cos(angle) * 170, Math.sin(angle) * 170, {
    xOffset,
    kind: 'rocket',
    color: 0xff9f43,
    radius: 7,
    turnRate: 1.8,
    maxSpeed: 260
  });
}

function fireLaser(scene, enemy) {
  if (!enemy || !enemy.active) return;
  GAME_AUDIO.play('enemyShot', 180);
  const laser = scene.add.rectangle(enemy.x, enemy.y + 58, 9, 118, 0x70f4ff, 0.82);
  laser.setDepth(6);
  laser.setBlendMode(Phaser.BlendModes.ADD);
  scene.physics.add.existing(laser);
  laser.body.setSize(9, 118);
  laser.body.setVelocity(0, 0);
  laser.setData('kind', 'laser');
  laser.setData('vx', 0);
  laser.setData('vy', 380);
  laser.setData('life', 980);
  scene.enemyBullets.add(laser);
}

function fireEnemyBullet(scene, enemy, vx = 0, vy = 240, options = {}) {
  if (!enemy || !enemy.active) return;
  GAME_AUDIO.play('enemyShot', 180);

  const bullet = options.kind === 'rocket'
    ? scene.add.image(enemy.x + (options.xOffset || 0), enemy.y + 32, 'attack_projectiles_sheet')
    : scene.add.circle(enemy.x + (options.xOffset || 0), enemy.y + 32, options.radius || 5, options.color || 0xff3d5e, 1);
  bullet.setDepth(6);
  if (options.kind === 'rocket') {
    bullet.setCrop(0, 0, 170, 190);
    bullet.setScale(0.16);
    bullet.setBlendMode(Phaser.BlendModes.ADD);
  }
  if (options.kind === 'orb') bullet.setBlendMode(Phaser.BlendModes.ADD);
  scene.physics.add.existing(bullet);
  bullet.body.setVelocity(0, 0);
  if (options.kind === 'rocket') bullet.body.setSize(26, 42);
  else bullet.body.setCircle(options.radius || 5);
  bullet.setData('vx', vx);
  bullet.setData('vy', vy);
  bullet.setData('kind', options.kind || 'pellet');
  bullet.setData('turnRate', options.turnRate || 0);
  bullet.setData('maxSpeed', options.maxSpeed || 0);
  bullet.setData('phase', Phaser.Math.FloatBetween(0, Math.PI * 2));
  scene.enemyBullets.add(bullet);
}

export function updateFormationDiveScheduler(scene, time) {
  if (!scene.activeWave || scene.activeWave.bossWave || time < scene.nextDiveAt) return;
  const members = scene.enemies.getChildren().filter((enemy) => (
    enemy
    && enemy.active
    && enemy.getData('formed')
    && enemy.getData('waveConfig')?.formation
    && !enemy.getData('diving')
    && !enemy.getData('boss')
  ));
  if (!members.length) return;

  const totalWaveEnemies = Math.max(1, scene.activeWave.spawns?.length || members.length);
  const survivorRatio = members.length / totalWaveEnemies;
  const simultaneousLimit = survivorRatio <= 0.34 ? 3 : survivorRatio <= 0.6 ? 2 : 1;
  const currentDivers = scene.enemies.getChildren().filter((enemy) => enemy?.active && enemy.getData('diving')).length;
  if (currentDivers >= simultaneousLimit) {
    scene.nextDiveAt = time + 380;
    return;
  }

  members.sort((a, b) => (a.getData('lastDiveAt') || 0) - (b.getData('lastDiveAt') || 0));
  const chosen = members[0];
  chosen.setData('diving', true);
  chosen.setData('diveStartAt', time);
  chosen.setData('diveDurationMs', survivorRatio <= 0.34 ? 1550 : 1850);
  chosen.setData('diveTargetX', scene.player?.active ? scene.player.x : GAME_W / 2);
  chosen.setData('diveTargetY', scene.player?.active ? Math.max(250, scene.player.y - 40) : GAME_H - 170);
  chosen.setData('diveNextShotAt', time + 430);
  chosen.setData('chargeUntil', time + 210);

  const gap = survivorRatio <= 0.34 ? 620 : survivorRatio <= 0.6 ? 920 : 1400;
  scene.nextDiveAt = time + gap;
}

export function updateBossAddSpawner(scene, time) {
  if (!scene.activeWave?.bossWave || !scene.nextBossAddAt || time < scene.nextBossAddAt) return;
  const boss = scene.enemies.getChildren().find((enemy) => enemy?.active && enemy.getData('boss'));
  if (!boss) return;
  const phase = boss.getData('bossPhase') || 1;
  const side = phase % 2 === 0 ? 'right' : 'left';
  const addPoolBase = Math.min(ENEMY_TYPES - 25, Math.floor((Math.max(1, scene.levelPlan?.id || 1) - 1) / 10));
  for (let i = 0; i < Math.min(phase + 1, 4); i++) {
    scheduleWaveEnemy(scene, i * 260, {
      waveId: 'boss-adds',
      waveType: 'sweep',
      type: addPoolBase + ((phase * 5 + i * 6) % 25) + 1,
      path: 'sweep',
      entryPathId: 'side_entry_arc',
      warningEdge: side,
      warningLeadMs: 620,
      dir: side === 'left' ? 1 : -1,
      slot: i - 1.5,
      duration: 4.6,
      hp: 2 + phase,
      formation: false,
      passive: false,
      fireRateScale: 1.15 - phase * 0.12,
      attackMode: phase >= 3 ? 'spread' : 'aimed'
    });
  }
  scene.nextBossAddAt = time + Math.max(3600, 6800 - phase * 1100);
}

export function enemyNextPoint(scene, enemy, time, dt) {
  const config = enemy.getData('waveConfig') || {};
  const duration = enemy.getData('duration') || 5;
  const age = (enemy.getData('age') || 0) + dt;
  const progress = age / duration;
  enemy.setData('age', age);

  if (config.formation && progress >= 0.72) {
    return formationCombatPoint(scene, enemy, time);
  }

  return getWavePoint(config, progress);
}

function formationSlotPoint(scene, enemy, time) {
  const config = enemy.getData('waveConfig') || {};
  const waveAge = Math.max(0, time - scene.activeWaveStartedAt);
  const driftX = Math.sin(waveAge * 0.00072) * GAME_W * 0.11;
  const driftY = Math.cos(waveAge * 0.00105) * 8;
  const phase = config.formationPhase || enemy.getData('phase') || 0;
  return {
    x: (config.formationX || GAME_W / 2) + driftX + Math.sin(time * 0.002 + phase) * 7,
    y: (config.formationY || 142) + driftY + Math.cos(time * 0.0017 + phase) * 4
  };
}

function formationCombatPoint(scene, enemy, time) {
  const slot = formationSlotPoint(scene, enemy, time);
  if (!enemy.getData('formed')) {
    enemy.setData('formed', true);
    enemy.setData('formedAt', time);
    enemy.setData('lastDiveAt', time - Phaser.Math.Between(900, 2200));
  }

  if (!enemy.getData('diving')) {
    enemy.setAlpha(1);
    return slot;
  }

  const startAt = enemy.getData('diveStartAt') || time;
  const duration = enemy.getData('diveDurationMs') || 1800;
  const p = Phaser.Math.Clamp((time - startAt) / duration, 0, 1);
  if (time < (enemy.getData('chargeUntil') || 0)) {
    enemy.setAlpha(0.55 + Math.sin(time * 0.06) * 0.32);
    return slot;
  }

  enemy.setAlpha(1);
  const config = enemy.getData('waveConfig') || {};
  const dir = config.dir || 1;
  const style = config.diveStyle || 'swoop';
  const targetX = enemy.getData('diveTargetX') || GAME_W / 2;
  const targetY = enemy.getData('diveTargetY') || GAME_H - 170;
  const wave = Math.sin(p * Math.PI);
  let point = {
    x: Phaser.Math.Linear(slot.x, targetX, wave) + Math.sin(p * Math.PI * 2) * 42 * dir,
    y: Phaser.Math.Linear(slot.y, targetY, wave)
  };

  if (style === 'loopDive') {
    const angle = -Math.PI / 2 + p * Math.PI * 2;
    point = {
      x: Phaser.Math.Linear(slot.x, targetX, wave) + Math.cos(angle) * 62 * dir,
      y: slot.y + wave * 210 + Math.sin(angle) * 42
    };
  } else if (style === 'sideHook') {
    point.x += wave * 88 * dir;
  } else if (style === 'straightDive') {
    point.x = slot.x + Math.sin(p * Math.PI * 2) * 22;
    point.y = slot.y + wave * 245;
  }

  const nextShotAt = enemy.getData('diveNextShotAt') || 0;
  if (time >= nextShotAt && p > 0.18 && p < 0.82) {
    fireEnemyAttack(scene, enemy, config);
    enemy.setData('diveNextShotAt', time + (enemy.getData('leader') ? 440 : 620));
  }

  if (p >= 1) {
    enemy.setData('diving', false);
    enemy.setData('lastDiveAt', time);
  }

  return point;
}

export function createBossHud(scene, boss) {
  if (scene.bossHpBar) scene.bossHpBar.destroy();
  if (scene.bossHpFill) scene.bossHpFill.destroy();
  scene.bossHpBar = scene.add.rectangle(GAME_W / 2, 74, GAME_W - 72, 10, 0x07101f, 0.86).setDepth(42);
  scene.bossHpBar.setStrokeStyle(1, 0xffd15c, 0.9);
  scene.bossHpFill = scene.add.rectangle(38, 74, GAME_W - 76, 6, 0xff3d5e, 0.95).setOrigin(0, 0.5).setDepth(43);
  boss.setData('bossHud', true);
  updateBossHud(scene, boss);
}

export function updateBossHud(scene, boss) {
  if (!scene.bossHpFill || !boss || !boss.active) return;
  const hp = Math.max(0, boss.getData('hp') || 0);
  const maxHp = Math.max(1, boss.getData('maxHp') || hp || 1);
  const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
  scene.bossHpFill.width = (GAME_W - 76) * ratio;
  scene.bossHpFill.fillColor = ratio <= 0.33 ? 0xff6f3d : ratio <= 0.66 ? 0xffd15c : 0xff3d5e;
}

export function clearBossHud(scene) {
  if (scene.bossHpBar) scene.bossHpBar.destroy();
  if (scene.bossHpFill) scene.bossHpFill.destroy();
  scene.bossHpBar = null;
  scene.bossHpFill = null;
}

export function handleBossPhase(scene, enemy) {
  if (!enemy.getData('boss')) return;
  const hp = Math.max(0, enemy.getData('hp') || 0);
  const maxHp = Math.max(1, enemy.getData('maxHp') || hp || 1);
  const ratio = hp / maxHp;
  const phase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
  const previous = enemy.getData('bossPhase') || 1;
  if (phase > previous) {
    enemy.setData('bossPhase', phase);
    enemy.setData('invulnerableUntil', scene.time.now + 650);
    enemy.setData('shootCooldown', 900);
    scene.enemyBullets.getChildren().forEach((bullet) => bullet.destroy());
    scene.cameras.main.flash(180, 255, 210, 92, false);
    scene.cameras.main.shake(180, 0.004);
    scene.flashText(`PHASE ${phase}`);
  }
  updateBossHud(scene, enemy);
}
