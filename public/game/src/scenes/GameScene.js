import { GAME_AUDIO, GAME_W, GAME_H, PLAYER_TYPES, PLAYER_FRAMES, BOLT_FRAMES, BANK_FX_FRAMES, ENEMY_TYPES, ENEMY_FRAMES, PLAYER_ANIM_SEQUENCE, ENEMY_ANIM_SEQUENCE, STAGE_KEYS, STAGE_NAMES } from '../config/constants.js';
import { levelReward, starsForScore } from '../config/economy.js';
import { addRunPoints, loadProfile } from '../state/playerState.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GalaxigaDemo');
    this.resetRunState();
  }

  resetRunState() {
    this.shipType = 1;
    this.playerFrame = 1;
    this.playerAnimIndex = 0;
    this.score = 0;
    this.lives = 3;
    this.upgrade = 1;
    this.enemySerial = 0;
    this.dragTarget = null;
    this.dragPower = 0;
    this.enemySpawned = 0;
    this.waveIndex = 0;
    this.nextWaveAt = 0;
    this.bossWaveReady = false;
    this.playerFxCooldown = 0;
    this.startGraceMs = 4200;
    this.bombs = 3;
    this.baseUpgrade = 1;
    this.magnetLevel = 0;
    this.runLevel = 1;
    this.levelGoal = 320;
    this.runFinished = false;
    this.stageIndex = 0;
    this.stageSwitchAt = 28000;
    this.stageDistance = 0;
  }

  preload() {
    for (let ship = 1; ship <= PLAYER_TYPES; ship++) {
      for (let frame = 1; frame <= PLAYER_FRAMES; frame++) {
        this.load.image(
          `player_${ship}_${frame}`,
          `assets/player/player_${String(ship).padStart(2, '0')}_${String(frame).padStart(2, '0')}.png`
        );
      }
    }

    for (let enemy = 1; enemy <= ENEMY_TYPES; enemy++) {
      for (let frame = 1; frame <= ENEMY_FRAMES; frame++) {
        this.load.image(
          `enemy_small_${enemy}_${frame}`,
          `assets/enemy_small/enemy_small_${String(enemy).padStart(2, '0')}_${String(frame).padStart(2, '0')}.png`
        );
      }
    }

    for (let frame = 1; frame <= BOLT_FRAMES; frame++) {
      this.load.image(
        `player_bolt_${frame}`,
        `assets/effects/player_bolt_${String(frame).padStart(2, '0')}.png`
      );
    }

    for (let frame = 1; frame <= BANK_FX_FRAMES; frame++) {
      this.load.image(
        `bank_fx_${frame}`,
        `assets/effects/bank_fx_${String(frame).padStart(2, '0')}.png`
      );
    }

    STAGE_KEYS.forEach((key) => {
      this.load.image(key, `assets/stage/${key}.png`);
    });

    ['pickup_power', 'pickup_full', 'pickup_bomb', 'medal_gold', 'medal_silver', 'bomb_ring'].forEach((key) => {
      this.load.image(key, `assets/stage/${key}.png`);
    });
  }

  create(data = {}) {
    this.resetRunState();
    const profile = loadProfile();
    this.runLevel = Math.max(1, data.level || 1);
    this.levelGoal = this.getLevelGoal(this.runLevel);
    this.shipType = profile.selectedShip || 1;
    this.baseUpgrade = Phaser.Math.Clamp(1 + (profile.upgrades.powerCore || 0), 1, 3);
    this.upgrade = this.baseUpgrade;
    this.lives = 3 + (profile.upgrades.armorPlating || 0);
    this.bombs = 3 + (profile.upgrades.bombRack || 0);
    this.magnetLevel = profile.upgrades.magnetField || 0;
    this.cameras.main.setBackgroundColor('#050713');
    GAME_AUDIO.startBattleMusic();
    const startStage = new URLSearchParams(window.location.search).get('stage');
    const startStageIndex = STAGE_KEYS.indexOf(`stage_${startStage}`);
    if (startStageIndex >= 0) {
      this.stageIndex = startStageIndex;
      this.stageSwitchAt = 32000;
    } else {
      this.stageIndex = (this.runLevel - 1) % STAGE_KEYS.length;
    }
    this.stageBgA = this.add.image(GAME_W / 2, GAME_H / 2, STAGE_KEYS[this.stageIndex]).setDepth(-30);
    this.stageBgB = this.add.image(GAME_W / 2, GAME_H / 2 - 1440, STAGE_KEYS[this.stageIndex]).setDepth(-30);
    this.stageBgA.setDisplaySize(GAME_W, 1440);
    this.stageBgB.setDisplaySize(GAME_W, 1440);
    this.stageOverlay = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x020615, 0.28).setDepth(-25);
    this.createStarfield();

    this.bullets = this.physics.add.group();
    this.enemyBullets = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.pickups = this.physics.add.group();
    this.motionFx = this.add.group();

    this.player = this.physics.add.image(GAME_W / 2, GAME_H - 90, 'player_1_1');
    this.player.setDepth(10);
    this.player.setScale(0.78);
    this.player.body.setSize(54, 70);
    this.player.body.setOffset(37, 28);
    this.player.setCollideWorldBounds(true);
    this.player.setData('spawnGrace', true);
    this.tweens.add({
      targets: this.player,
      alpha: 0.55,
      yoyo: true,
      repeat: 7,
      duration: 170,
      onComplete: () => {
        this.player.alpha = 1;
        this.player.setData('spawnGrace', false);
      }
    });

    this.dragLine = this.add.graphics().setDepth(5);
    this.engineGlow = this.add.circle(this.player.x, this.player.y + 42, 15, 0x26ddff, 0.32).setDepth(6);
    this.engineGlow.setBlendMode(Phaser.BlendModes.ADD);

    this.leftPod = this.add.rectangle(0, 0, 10, 24, 0x45d9ff, 0.85).setDepth(9);
    this.rightPod = this.add.rectangle(0, 0, 10, 24, 0x45d9ff, 0.85).setDepth(9);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,ONE,TWO,THREE,FOUR,FIVE,SIX,SPACE,B');

    this.input.on('pointerdown', (pointer) => {
      GAME_AUDIO.startBattleMusic();
      this.setDragTarget(pointer);
    });
    this.input.on('pointermove', (pointer) => {
      if (pointer.isDown) this.setDragTarget(pointer);
    });
    this.input.on('pointerup', () => {
      this.dragTarget = null;
    });

    this.input.keyboard.on('keydown', (event) => {
      GAME_AUDIO.startBattleMusic();
      const keyMap = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Digit6: 6 };
      if (keyMap[event.code]) {
        const profile = loadProfile();
        if (profile.ownedShips.includes(keyMap[event.code])) {
          this.shipType = keyMap[event.code];
          this.flashText(`SHIP ${this.shipType}`);
        } else {
          this.flashText('LOCKED');
        }
      } else if (event.code === 'Space' || event.code === 'KeyB') {
        this.useBomb();
      } else if (event.code === 'Escape' || event.code === 'KeyM') {
        this.finishRun();
      }
    });

    this.scoreText = this.add.text(16, 14, 'SCORE 0', {
      fontSize: '18px',
      fontFamily: 'monospace',
      color: '#ffffff'
    }).setDepth(30);

    this.statusText = this.add.text(16, 40, 'LVL 1  |  LIVES 3', {
      fontSize: '13px',
      fontFamily: 'monospace',
      color: '#92d9ff'
    }).setDepth(30);

    this.bombButton = this.add.circle(GAME_W - 54, GAME_H - 58, 28, 0x15274c, 0.78).setDepth(35);
    this.bombButton.setStrokeStyle(2, 0x83d7ff, 0.85);
    this.bombButton.setInteractive({ useHandCursor: true });
    this.bombLabel = this.add.text(GAME_W - 54, GAME_H - 67, 'B', {
      fontSize: '24px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#091020',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(36);
    this.bombButton.on('pointerdown', () => this.useBomb());

    this.titleText = this.add.text(GAME_W / 2, 92, `SECTOR ${this.runLevel}`, {
      fontSize: '22px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#17203f',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(30);

    this.tweens.add({
      targets: this.titleText,
      alpha: 0,
      y: 72,
      delay: 1400,
      duration: 900,
      ease: 'Quad.easeOut'
    });
    this.time.delayedCall(2500, () => {
      if (this.titleText && this.titleText.active) this.titleText.destroy();
    });

    this.time.addEvent({
      delay: 95,
      loop: true,
      callback: this.animateSprites,
      callbackScope: this
    });

    this.time.addEvent({
      delay: 155,
      loop: true,
      callback: this.firePlayerBullets,
      callbackScope: this
    });

    this.physics.add.overlap(this.bullets, this.enemies, this.hitEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemies, this.playerHit, null, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.playerHit, null, this);
    this.physics.add.overlap(this.player, this.pickups, this.collectPickup, null, this);
    this.updateHud();

    this.launchWave('intro');
    this.waveIndex = 1;
    this.nextWaveAt = 4300;
  }

  createStarfield() {
    this.stars = [];
    for (let i = 0; i < 100; i++) {
      const star = this.add.circle(
        Phaser.Math.Between(0, GAME_W),
        Phaser.Math.Between(0, GAME_H),
        Phaser.Math.FloatBetween(0.7, 1.8),
        0xffffff,
        Phaser.Math.FloatBetween(0.20, 0.82)
      );
      star.speed = Phaser.Math.FloatBetween(0.25, 1.7);
      this.stars.push(star);
    }
  }

  animateSprites() {
    this.playerAnimIndex = (this.playerAnimIndex + 1) % PLAYER_ANIM_SEQUENCE.length;
    this.playerFrame = PLAYER_ANIM_SEQUENCE[this.playerAnimIndex];
    this.player.setTexture(`player_${this.shipType}_${this.playerFrame}`);

    this.enemies.getChildren().forEach((enemy) => {
      if (!enemy || !enemy.active) return;
      let animIndex = enemy.getData('animIndex') || 0;
      animIndex = (animIndex + 1) % ENEMY_ANIM_SEQUENCE.length;
      const frame = ENEMY_ANIM_SEQUENCE[animIndex];
      enemy.setData('animIndex', animIndex);
      enemy.setData('frame', frame);
      enemy.setTexture(`${enemy.getData('asset')}_${frame}`);
    });

  }

  setDragTarget(pointer) {
    this.dragTarget = {
      x: Phaser.Math.Clamp(pointer.x, 32, GAME_W - 32),
      y: Phaser.Math.Clamp(pointer.y, 80, GAME_H - 36)
    };
  }

  firePlayerBullets() {
    if (!this.player.active) return;
    GAME_AUDIO.play('shot', 90);

    const shots = [{ x: this.player.x, y: this.player.y - 50, vx: 0, tint: 0xffffff, scale: 0.23 }];

    if (this.upgrade >= 2) {
      shots.push({ x: this.player.x - 23, y: this.player.y - 34, vx: -35, tint: 0xff66d7, scale: 0.19 });
      shots.push({ x: this.player.x + 23, y: this.player.y - 34, vx: 35, tint: 0xff66d7, scale: 0.19 });
    }

    if (this.upgrade >= 3) {
      shots.push({ x: this.player.x - 11, y: this.player.y - 56, vx: -90, tint: 0xffe36f, scale: 0.17 });
      shots.push({ x: this.player.x + 11, y: this.player.y - 56, vx: 90, tint: 0xffe36f, scale: 0.17 });
    }

    shots.forEach((shot) => {
      const bullet = this.physics.add.image(shot.x, shot.y, 'player_bolt_1');
      bullet.setDepth(7);
      bullet.setScale(shot.scale);
      bullet.setTint(shot.tint);
      bullet.setBlendMode(Phaser.BlendModes.ADD);
      bullet.body.setVelocity(0, 0);
      bullet.body.setSize(24, 84);
      bullet.setData('vx', shot.vx);
      bullet.setData('vy', -760);
      bullet.setData('frame', 1);
      bullet.setData('frameTime', 0);
      bullet.isPlayerBullet = true;
      this.bullets.add(bullet);
    });
  }

  scheduleWaveEnemy(delay, config) {
    this.time.delayedCall(delay, () => this.createEnemy(config));
  }

  getSquadTypes(pattern, waveLevel) {
    const chapter = Math.floor(waveLevel / 4) % 3;
    const decks = {
      intro: [[1, 1, 2], [3, 3, 1], [10, 10, 1]],
      vee: [[1, 1, 1, 2, 2], [4, 4, 4, 5, 5], [10, 10, 10, 2, 2]],
      sweepLeft: [[2, 2, 2, 2], [7, 7, 7, 2], [10, 10, 10, 10]],
      sweepRight: [[3, 3, 3, 3], [5, 5, 5, 3], [8, 8, 8, 3]],
      pincer: [[2, 2, 7, 7], [4, 4, 10, 10], [5, 5, 7, 7]],
      loop: [[4, 4, 4, 5], [5, 5, 4, 4], [9, 9, 3, 3]],
      leaderColumn: [[6, 1, 1, 1], [8, 3, 3, 3], [9, 10, 10, 10]]
    };
    const choices = decks[pattern] || decks.vee;
    return choices[chapter % choices.length];
  }

  getEnemyProfile(type) {
    const profiles = {
      1: { role: 'scout', hp: 2, scale: 0.62, body: [42, 42, 21, 21], fireDelay: [1700, 2300], fireChance: 18, speed: 1.05, score: 15 },
      2: { role: 'dart', hp: 2, scale: 0.64, body: [44, 42, 20, 22], fireDelay: [1550, 2200], fireChance: 24, speed: 1.12, score: 18 },
      3: { role: 'interceptor', hp: 3, scale: 0.66, body: [46, 44, 19, 20], fireDelay: [1450, 2100], fireChance: 28, speed: 1.0, score: 22 },
      4: { role: 'insect', hp: 3, scale: 0.68, body: [48, 46, 18, 19], fireDelay: [1500, 2200], fireChance: 20, speed: 0.95, score: 24 },
      5: { role: 'crescent', hp: 3, scale: 0.66, body: [50, 44, 17, 20], fireDelay: [1500, 2150], fireChance: 26, speed: 1.03, score: 24 },
      6: { role: 'bomber', hp: 5, scale: 0.72, body: [50, 52, 17, 16], fireDelay: [1250, 1900], fireChance: 34, speed: 0.78, score: 32 },
      7: { role: 'stealth', hp: 4, scale: 0.7, body: [48, 50, 18, 17], fireDelay: [1300, 1900], fireChance: 30, speed: 0.92, score: 30 },
      8: { role: 'twinpod', hp: 4, scale: 0.72, body: [52, 48, 16, 18], fireDelay: [1200, 1850], fireChance: 32, speed: 0.88, score: 30 },
      9: { role: 'saucer', hp: 4, scale: 0.68, body: [52, 40, 16, 22], fireDelay: [1400, 2100], fireChance: 22, speed: 0.82, score: 28 },
      10: { role: 'needle', hp: 2, scale: 0.6, body: [34, 52, 25, 16], fireDelay: [1600, 2350], fireChance: 18, speed: 1.18, score: 20 }
    };
    return profiles[type] || profiles[1];
  }

  launchWave(forcedPattern) {
    const earlyPatterns = ['vee', 'sweepLeft', 'sweepRight'];
    const midPatterns = ['vee', 'sweepLeft', 'sweepRight', 'pincer', 'loop'];
    const latePatterns = ['vee', 'sweepLeft', 'sweepRight', 'pincer', 'loop', 'leaderColumn'];
    const waveLevel = this.waveIndex;
    const patterns = waveLevel < 4 ? earlyPatterns : waveLevel < 8 ? midPatterns : latePatterns;
    const pattern = forcedPattern || patterns[this.waveIndex % patterns.length];
    const difficulty = Phaser.Math.Clamp((waveLevel - 2) / 9, 0, 1);
    const gentleCount = waveLevel < 3 ? 3 : waveLevel < 6 ? 4 : 5;
    const passiveWave = waveLevel < 4;
    const squadTypes = this.getSquadTypes(pattern, waveLevel);

    if (!forcedPattern) {
      this.waveIndex++;
    }

    if (!forcedPattern && this.waveIndex >= 6 && this.waveIndex % 6 === 0) {
      this.spawnBoss();
      this.nextWaveAt = 7600;
      return;
    }

    if (pattern === 'intro') {
      [-1, 0, 1].forEach((slot, index) => {
        this.scheduleWaveEnemy(index * 420, {
          type: squadTypes[index % squadTypes.length],
          path: 'intro',
          slot,
          duration: 7.2,
          hp: 2,
          passive: true
        });
      });
      this.nextWaveAt = 5200;
    } else if (pattern === 'vee') {
      const slots = gentleCount <= 3 ? [-1, 0, 1] : gentleCount === 4 ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2];
      slots.forEach((slot, index) => {
        this.scheduleWaveEnemy(index * 130, {
          type: squadTypes[index % squadTypes.length],
          path: 'vee',
          slot,
          duration: 6.3,
          hp: slot === 0 ? 4 + Math.floor(difficulty * 2) : 2 + Math.floor(difficulty * 2),
          passive: passiveWave
        });
      });
      this.nextWaveAt = 4700;
    } else if (pattern === 'sweepLeft' || pattern === 'sweepRight') {
      const dir = pattern === 'sweepLeft' ? 1 : -1;
      for (let i = 0; i < gentleCount; i++) {
        this.scheduleWaveEnemy(i * 190, {
          type: squadTypes[i % squadTypes.length],
          path: 'sweep',
          dir,
          slot: i,
          duration: 5.7,
          hp: 2 + Math.floor(difficulty * 2),
          passive: passiveWave
        });
      }
      this.nextWaveAt = 4400;
    } else if (pattern === 'pincer') {
      const count = this.waveIndex < 7 ? 3 : 4;
      for (let i = 0; i < count; i++) {
        this.scheduleWaveEnemy(i * 260, {
          type: squadTypes[i % squadTypes.length],
          path: 'pincer',
          dir: i % 2 === 0 ? 1 : -1,
          slot: i,
          duration: 5.4,
          hp: 3 + Math.floor(difficulty * 2),
          passive: passiveWave
        });
      }
      this.nextWaveAt = 4700;
    } else if (pattern === 'loop') {
      const count = this.waveIndex < 8 ? 3 : 4;
      for (let i = 0; i < count; i++) {
        this.scheduleWaveEnemy(i * 300, {
          type: squadTypes[i % squadTypes.length],
          path: 'loop',
          dir: i % 2 === 0 ? 1 : -1,
          slot: i,
          duration: 6.2,
          hp: 3 + Math.floor(difficulty * 2),
          passive: passiveWave
        });
      }
      this.nextWaveAt = 5200;
    } else {
      for (let i = 0; i < 4; i++) {
        this.scheduleWaveEnemy(i * 320, {
          type: squadTypes[i % squadTypes.length],
          path: 'leaderColumn',
          slot: i,
          duration: 6.4,
          hp: i === 0 ? 7 + Math.floor(difficulty * 3) : 3 + Math.floor(difficulty * 2),
          leader: i === 0,
          passive: passiveWave
        });
      }
      this.nextWaveAt = 5400;
    }

  }

  createEnemy(config = {}) {
    const type = config.type || Phaser.Math.Between(1, ENEMY_TYPES);
    const profile = this.getEnemyProfile(type);
    const key = `enemy_small_${type}_1`;
    const start = this.getWavePoint(config, 0);
    const enemy = this.physics.add.image(start.x, start.y, key);
    enemy.setDepth(8);
    enemy.setScale(config.eliteBoss ? profile.scale * 1.55 : config.leader ? profile.scale * 1.18 : profile.scale);
    enemy.setData('asset', `enemy_small_${type}`);
    enemy.setData('profile', profile);
    enemy.setData('boss', !!config.eliteBoss);
    enemy.setData('frame', 1);
    enemy.setData('animIndex', 0);
    enemy.setData('hp', config.hp || profile.hp);
    enemy.setData('phase', Phaser.Math.FloatBetween(0, Math.PI * 2));
    enemy.setData('serial', this.enemySerial++);
    enemy.setData('waveConfig', config);
    enemy.setData('age', 0);
    enemy.setData('duration', (config.duration || 5) / profile.speed);
    enemy.setData('prevX', start.x);
    enemy.setData('prevY', start.y);
    enemy.setData('shootCooldown', config.passive ? 99999 : config.leader ? 1150 : Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1]));
    enemy.setData('bankFxCooldown', 0);
    enemy.setAlpha(0.12);
    enemy.body.setVelocity(0, 0);
    enemy.body.setSize(
      config.eliteBoss ? profile.body[0] + 14 : config.leader ? profile.body[0] + 8 : profile.body[0],
      config.eliteBoss ? profile.body[1] + 14 : config.leader ? profile.body[1] + 8 : profile.body[1]
    );
    enemy.body.setOffset(profile.body[2], profile.body[3]);
    this.enemies.add(enemy);
    this.enemySpawned++;

    this.tweens.add({
      targets: enemy,
      alpha: 1,
      duration: 220,
      ease: 'Quad.easeOut'
    });

    return enemy;
  }

  spawnEnemy(enterVisible = false) {
    const type = Phaser.Math.Between(1, ENEMY_TYPES);
    return this.createEnemy({
      type,
      path: enterVisible ? 'intro' : 'vee',
      slot: Phaser.Math.Between(-2, 2),
      duration: 4.8,
      hp: 5
    });
  }

  spawnBoss() {
    this.flashText('CARRIER BOSS');
    this.spawnAirBoss();
    [
      { type: 8, slot: -1, delay: 800, hp: 5, leader: true },
      { type: 6, slot: 1, delay: 1180, hp: 5, leader: true }
    ].forEach((escort) => {
      this.scheduleWaveEnemy(escort.delay, {
        type: escort.type,
        path: 'boss',
        slot: escort.slot,
        duration: 8.8,
        hp: escort.hp,
        leader: escort.leader
      });
    });
  }

  spawnAirBoss() {
    this.scheduleWaveEnemy(0, {
      type: 9,
      path: 'boss',
      slot: 0,
      duration: 9.5,
      hp: 22,
      eliteBoss: true
    });
  }

  getWavePoint(config, progress) {
    const t = Phaser.Math.Clamp(progress, 0, 1);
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
        x: Phaser.Math.Linear(startX, endX, smooth),
        y: yBase + Math.sin(t * Math.PI) * 170 + t * 170
      };
    }

    if (path === 'pincer') {
      const startX = dir > 0 ? -54 : GAME_W + 54;
      const meetX = 240 + dir * (36 + slot * 5);
      const exitX = dir > 0 ? GAME_W + 88 : -88;
      return {
        x: t < 0.55
          ? Phaser.Math.Linear(startX, meetX, t / 0.55)
          : Phaser.Math.Linear(meetX, exitX, (t - 0.55) / 0.45),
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

    if (path === 'boss') {
      return {
        x: GAME_W / 2 + slot * 74 + Math.sin(t * Math.PI * 5 + slot * 0.8) * (slot === 0 ? 70 : 42),
        y: t < 0.25 ? Phaser.Math.Linear(-110 - Math.abs(slot) * 30, 118 + Math.abs(slot) * 24, t / 0.25) : 118 + Math.abs(slot) * 24 + Math.sin(t * Math.PI * 4) * 22
      };
    }

    const laneX = 240 + slot * 72;
    return {
      x: laneX + Math.sin(t * Math.PI * 2 + slot * 0.55) * (34 + Math.abs(slot) * 9),
      y: -42 + t * 585 + Math.abs(slot) * 34
    };
  }

  fireAimedEnemyBullet(enemy, speed = 235, spread = 0) {
    if (!enemy || !enemy.active || !this.player.active) return;
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y) + Phaser.Math.DegToRad(spread);
    this.fireEnemyBullet(enemy, Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  fireEnemyBullet(enemy, vx = 0, vy = 240) {
    if (!enemy || !enemy.active) return;
    GAME_AUDIO.play('enemyShot', 180);

    const bullet = this.add.circle(enemy.x, enemy.y + 32, 5, 0xff3d5e, 1);
    bullet.setDepth(6);
    this.physics.add.existing(bullet);
    bullet.body.setVelocity(0, 0);
    bullet.body.setCircle(5);
    bullet.setData('vx', vx);
    bullet.setData('vy', vy);
    this.enemyBullets.add(bullet);
  }

  hitEnemy(bullet, enemy) {
    if (enemy.y < 38) {
      bullet.destroy();
      return;
    }

    bullet.destroy();

    const hp = (enemy.getData('hp') || 1) - 1;
    enemy.setData('hp', hp);

    this.spawnHitSpark(enemy.x, enemy.y, enemy.getData('boss') ? 0xff435f : 0x8ff7ff);

    if (hp <= 0) {
      GAME_AUDIO.play('explosion', 70);
      const profile = enemy.getData('profile') || { score: 25 };
      this.score += enemy.getData('boss') ? 300 : profile.score;
      this.upgrade = Phaser.Math.Clamp(this.baseUpgrade + Math.floor(this.score / 320), 1, 3);
      this.maybeDropPickup(enemy);
      enemy.destroy();
      this.updateHud();
      this.checkLevelClear();
    }
  }

  maybeDropPickup(enemy) {
    const roll = Phaser.Math.Between(1, 100);
    let kind = null;

    if (enemy.getData('boss')) kind = 'pickup_full';
    else if (roll <= 8) kind = 'pickup_power';
    else if (roll <= 11) kind = 'pickup_bomb';
    else if (roll <= 20) kind = roll % 2 === 0 ? 'medal_gold' : 'medal_silver';

    if (!kind) return;

    const pickup = this.physics.add.image(enemy.x, enemy.y, kind);
    pickup.setDepth(12);
    pickup.setScale(kind.startsWith('medal') ? 0.34 : 0.32);
    pickup.setData('kind', kind);
    pickup.setData('vy', kind.startsWith('medal') ? 92 : 72);
    pickup.setData('bob', Phaser.Math.FloatBetween(0, Math.PI * 2));
    pickup.body.setSize(42, 42);
    pickup.body.setVelocity(0, 0);
    this.pickups.add(pickup);
  }

  collectPickup(player, pickup) {
    const kind = pickup.getData('kind');
    pickup.destroy();

    if (kind === 'pickup_power') {
      this.score += 25;
      this.upgrade = Phaser.Math.Clamp(this.upgrade + 1, 1, 3);
      this.flashText('POWER UP');
    } else if (kind === 'pickup_full') {
      this.score += 75;
      this.upgrade = 3;
      this.flashText('FULL POWER');
    } else if (kind === 'pickup_bomb') {
      this.bombs = Phaser.Math.Clamp(this.bombs + 1, 0, 6);
      this.flashText('BOMB +1');
    } else {
      this.score += kind === 'medal_gold' ? 100 : 50;
    }

    this.updateHud();
    this.checkLevelClear();
    GAME_AUDIO.play('pickup', 80);
  }

  useBomb() {
    if (this.bombs <= 0 || this.player.getData('bombing')) return;
    GAME_AUDIO.play('bomb');

    this.bombs -= 1;
    this.player.setData('bombing', true);
    this.cameras.main.flash(180, 120, 220, 255);
    this.cameras.main.shake(220, 0.006);

    const ring = this.add.image(this.player.x, this.player.y - 40, 'bomb_ring').setDepth(45);
    ring.setBlendMode(Phaser.BlendModes.ADD);
    ring.setScale(0.3);
    this.tweens.add({
      targets: ring,
      scale: 5.8,
      alpha: 0,
      duration: 520,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy()
    });

    this.enemyBullets.getChildren().forEach((bullet) => bullet.destroy());
    this.enemies.getChildren().forEach((enemy) => {
      if (!enemy || !enemy.active) return;
      const hp = (enemy.getData('hp') || 1) - (enemy.getData('boss') ? 8 : 4);
      enemy.setData('hp', hp);
      this.spawnHitSpark(enemy.x, enemy.y, 0xffe66d);
          if (hp <= 0) {
            const profile = enemy.getData('profile') || { score: 25 };
            this.score += enemy.getData('boss') ? 300 : profile.score;
            this.maybeDropPickup(enemy);
            enemy.destroy();
          }
        });

        this.updateHud();
        this.checkLevelClear();
    this.time.delayedCall(650, () => this.player.setData('bombing', false));
  }

  playerHit(player, danger) {
    if (!danger.active || player.getData('invincible') || player.getData('spawnGrace')) return;
    GAME_AUDIO.play('damage');

    danger.destroy();
    this.lives -= 1;
    this.updateHud();
    this.flashText('HIT!');

    player.setData('invincible', true);
    this.tweens.add({
      targets: player,
      alpha: 0.25,
      yoyo: true,
      repeat: 5,
      duration: 90,
      onComplete: () => {
        player.alpha = 1;
        player.setData('invincible', false);
      }
    });

    if (this.lives <= 0) {
      this.finishRun();
    }
  }

  finishRun(forceClear = false) {
    if (this.runFinished) return;
    this.runFinished = true;
    const profile = loadProfile();
    const firstClear = !profile.completedLevels[this.runLevel];
    const stars = forceClear || this.score > 0 ? starsForScore(this.score, this.runLevel) : 0;
    const reward = stars > 0 ? levelReward(this.runLevel, stars, firstClear) : 0;
    const { earned } = addRunPoints(this.score, this.runLevel, stars, reward);
    GAME_AUDIO.stopBattleMusic();
    this.scene.start('LevelMapScene', { earned, level: this.runLevel, stars });
  }

  getLevelGoal(level) {
    return Math.round(260 + level * 115 + Math.pow(level, 1.32) * 86);
  }

  checkLevelClear() {
    if (this.score < this.levelGoal || this.runFinished) return;
    this.flashText('SECTOR CLEAR');
    this.time.delayedCall(720, () => this.finishRun(true));
  }

  spawnHitSpark(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const p = this.add.rectangle(x, y, 3, 3, color, 1);
      this.physics.add.existing(p);
      p.body.setVelocity(
        Phaser.Math.Between(-150, 150),
        Phaser.Math.Between(-150, 150)
      );
      this.tweens.add({
        targets: p,
        alpha: 0,
        scale: 0,
        duration: 340,
        onComplete: () => p.destroy()
      });
    }
  }

  flashText(message) {
    const txt = this.add.text(GAME_W / 2, GAME_H / 2 - 80, message, {
      fontSize: '24px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#111a35',
      strokeThickness: 5
    }).setOrigin(0.5).setDepth(40);

    this.tweens.add({
      targets: txt,
      y: txt.y - 40,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy()
    });
  }

  updateHud() {
    this.scoreText.setText(`SCORE ${this.score}`);
    this.statusText.setText(`SECTOR ${this.runLevel}  |  GOAL ${this.levelGoal}  |  LVL ${this.upgrade}  |  LIVES ${this.lives}  |  BOMB ${this.bombs}`);
    if (this.bombLabel) this.bombLabel.setText(`B${this.bombs}`);
  }

  syncBody(gameObject) {
    if (gameObject.body && gameObject.body.updateFromGameObject) {
      gameObject.body.updateFromGameObject();
    }
  }

  spawnBankFx(x, y, angle = 0, scale = 0.28, flipX = false) {
    const fx = this.add.image(x, y, 'bank_fx_1');
    fx.setDepth(6);
    fx.setScale(scale);
    fx.setRotation(angle);
    fx.setFlipX(flipX);
    fx.setBlendMode(Phaser.BlendModes.ADD);
    fx.setAlpha(0.72);
    fx.setData('frame', 1);
    fx.setData('frameTime', 0);
    fx.setData('life', 260);
    this.motionFx.add(fx);
    return fx;
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.stageDistance += 82 * dt;
    this.stageBgA.y += 82 * dt;
    this.stageBgB.y += 82 * dt;
    if (this.stageBgA.y >= GAME_H / 2 + 1440) this.stageBgA.y = this.stageBgB.y - 1440;
    if (this.stageBgB.y >= GAME_H / 2 + 1440) this.stageBgB.y = this.stageBgA.y - 1440;
    if (time > this.stageSwitchAt) {
      this.stageIndex = (this.stageIndex + 1) % STAGE_KEYS.length;
      this.stageDistance = 0;
      this.stageBgA.y = GAME_H / 2;
      this.stageBgB.y = GAME_H / 2 - 1440;
      this.stageBgA.setTexture(STAGE_KEYS[this.stageIndex]);
      this.stageBgB.setTexture(STAGE_KEYS[this.stageIndex]);
      this.stageSwitchAt = time + 32000;
      this.flashText(STAGE_NAMES[this.stageIndex]);
    }

    if (time >= this.nextWaveAt) {
      this.launchWave();
      this.nextWaveAt = time + this.nextWaveAt;
    }

    for (const star of this.stars) {
      star.y += star.speed * (delta / 16.67);
      if (star.y > GAME_H + 4) {
        star.y = -4;
        star.x = Phaser.Math.Between(0, GAME_W);
      }
    }

    const speed = 320;
    this.player.body.setVelocity(0, 0);
    this.dragLine.clear();

    if (this.dragTarget) {
      const dx = this.dragTarget.x - this.player.x;
      const dy = this.dragTarget.y - this.player.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const follow = 1 - Math.pow(0.83, delta / 16.67);
      const oldX = this.player.x;
      const oldY = this.player.y;

      this.player.x = Phaser.Math.Clamp(Phaser.Math.Linear(this.player.x, this.dragTarget.x, follow), 32, GAME_W - 32);
      this.player.y = Phaser.Math.Clamp(Phaser.Math.Linear(this.player.y, this.dragTarget.y, follow), 80, GAME_H - 36);
      this.player.body.setVelocity((this.player.x - oldX) / dt, (this.player.y - oldY) / dt);
      this.player.angle = Phaser.Math.Clamp(dx * 0.08, -16, 16);
      this.player.setScale(0.78 + Math.min(distance, 120) * 0.00045, 0.78 - Math.min(distance, 120) * 0.00022);
      this.dragPower = Phaser.Math.Linear(this.dragPower, Math.min(distance / 120, 1), 0.18);

      this.dragLine.lineStyle(2 + this.dragPower * 2, 0x48e8ff, 0.16 + this.dragPower * 0.28);
      this.dragLine.beginPath();
      this.dragLine.moveTo(this.dragTarget.x, this.dragTarget.y);
      this.dragLine.lineTo(this.player.x, this.player.y);
      this.dragLine.strokePath();
    } else {
      this.dragPower = Phaser.Math.Linear(this.dragPower, 0, 0.12);
      this.player.angle = Phaser.Math.Linear(this.player.angle, 0, 0.18);
      this.player.setScale(
        Phaser.Math.Linear(this.player.scaleX, 0.78, 0.18),
        Phaser.Math.Linear(this.player.scaleY, 0.78, 0.18)
      );

      if (this.cursors.left.isDown || this.keys.A.isDown) this.player.body.setVelocityX(-speed);
      if (this.cursors.right.isDown || this.keys.D.isDown) this.player.body.setVelocityX(speed);
      if (this.cursors.up.isDown || this.keys.W.isDown) this.player.body.setVelocityY(-speed);
      if (this.cursors.down.isDown || this.keys.S.isDown) this.player.body.setVelocityY(speed);
    }

    this.leftPod.setPosition(this.player.x - 42, this.player.y + 16);
    this.rightPod.setPosition(this.player.x + 42, this.player.y + 16);
    this.leftPod.setVisible(this.upgrade >= 2);
    this.rightPod.setVisible(this.upgrade >= 2);
    this.engineGlow.setPosition(this.player.x, this.player.y + 43);
    this.engineGlow.setScale(0.82 + this.dragPower * 0.85, 0.62 + this.dragPower * 0.32);
    this.engineGlow.setAlpha(0.18 + this.dragPower * 0.22);
    this.playerFxCooldown -= delta;
    if (this.playerFxCooldown <= 0 && (Math.abs(this.player.body.velocity.x) > 70 || this.dragPower > 0.2)) {
      const bank = Phaser.Math.Clamp(this.player.body.velocity.x / 360, -1, 1);
      this.spawnBankFx(this.player.x - bank * 18, this.player.y + 42, Phaser.Math.DegToRad(90 + bank * 22), 0.18 + Math.abs(bank) * 0.06, bank < 0);
      this.playerFxCooldown = 75;
    }

    this.enemies.getChildren().forEach((enemy) => {
      if (!enemy || !enemy.active) return;

      const config = enemy.getData('waveConfig') || {};
      const duration = enemy.getData('duration') || 5;
      const age = (enemy.getData('age') || 0) + dt;
      const progress = age / duration;
      const next = this.getWavePoint(config, progress);
      const prevX = enemy.getData('prevX') || enemy.x;
      const prevY = enemy.getData('prevY') || enemy.y;
      const dx = next.x - prevX;
      const dy = next.y - prevY;
      const boss = enemy.getData('boss');

      enemy.setData('age', age);
      enemy.setData('prevX', next.x);
      enemy.setData('prevY', next.y);
      enemy.x = next.x;
      enemy.y = next.y;
      enemy.angle = Phaser.Math.Clamp(dx * (boss ? 0.18 : 0.5), -30, 30);
      this.syncBody(enemy);

      let shootCooldown = (enemy.getData('shootCooldown') || 999) - delta;
      if (enemy.y > 70 && enemy.y < GAME_H - 80 && shootCooldown <= 0) {
        const profile = enemy.getData('profile') || { fireChance: 25, fireDelay: [1400, 2200] };
        if (boss) {
          this.fireAimedEnemyBullet(enemy, 215, -12);
          this.fireAimedEnemyBullet(enemy, 230, 0);
          this.fireAimedEnemyBullet(enemy, 215, 12);
          shootCooldown = 660;
        } else if (config.leader || Phaser.Math.Between(0, 100) < profile.fireChance) {
          this.fireAimedEnemyBullet(enemy, config.leader ? 255 : 225, Phaser.Math.Between(-8, 8));
          shootCooldown = config.leader ? 1200 : Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1]);
        } else {
          shootCooldown = Phaser.Math.Between(profile.fireDelay[0], profile.fireDelay[1]);
        }
      }
      enemy.setData('shootCooldown', shootCooldown);

      let bankFxCooldown = (enemy.getData('bankFxCooldown') || 0) - delta;
      if (bankFxCooldown <= 0 && Math.abs(dx) > 0.8 && enemy.y > 10 && enemy.y < GAME_H - 30) {
        this.spawnBankFx(enemy.x - Math.sign(dx) * 18, enemy.y + 20, Phaser.Math.DegToRad(90 + Math.sign(dx) * 36), boss ? 0.2 : 0.15, dx < 0);
        bankFxCooldown = boss ? 130 : 180;
      }
      enemy.setData('bankFxCooldown', bankFxCooldown);

      if (progress > 1.04 || enemy.y > GAME_H + 110 || enemy.x < -120 || enemy.x > GAME_W + 120) enemy.destroy();
    });

    this.bullets.getChildren().forEach((bullet) => {
      if (!bullet || !bullet.active) return;

      bullet.x += (bullet.getData('vx') || 0) * dt;
      bullet.y += (bullet.getData('vy') || -760) * dt;

      let frameTime = (bullet.getData('frameTime') || 0) + delta;
      if (frameTime > 34) {
        frameTime = 0;
        let frame = (bullet.getData('frame') || 1) + 1;
        if (frame > BOLT_FRAMES) frame = 1;
        bullet.setData('frame', frame);
        bullet.setTexture(`player_bolt_${frame}`);
      }
      bullet.setData('frameTime', frameTime);
      bullet.rotation = Math.sin(time * 0.026 + bullet.x) * 0.025;
      this.syncBody(bullet);

      if (bullet.y < -72) bullet.destroy();
    });

    this.enemyBullets.getChildren().forEach((bullet) => {
      if (!bullet || !bullet.active) return;

      bullet.x += (bullet.getData('vx') || 0) * dt;
      bullet.y += (bullet.getData('vy') || 240) * dt;
      this.syncBody(bullet);

      if (bullet.y > GAME_H + 32) bullet.destroy();
    });

    this.pickups.getChildren().forEach((pickup) => {
      if (!pickup || !pickup.active) return;

      const bob = (pickup.getData('bob') || 0) + dt * 4;
      pickup.setData('bob', bob);
      if (this.magnetLevel > 0) {
        const radius = 72 + this.magnetLevel * 34;
        const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, pickup.x, pickup.y);
        if (distance < radius) {
          const pull = (1 - distance / radius) * (120 + this.magnetLevel * 55) * dt;
          const angle = Phaser.Math.Angle.Between(pickup.x, pickup.y, this.player.x, this.player.y);
          pickup.x += Math.cos(angle) * pull;
          pickup.y += Math.sin(angle) * pull;
        }
      }
      pickup.y += (pickup.getData('vy') || 75) * dt;
      pickup.x += Math.sin(bob) * 0.55;
      pickup.angle += 70 * dt;
      this.syncBody(pickup);

      if (pickup.y > GAME_H + 50) pickup.destroy();
    });

    this.motionFx.getChildren().forEach((fx) => {
      if (!fx || !fx.active) return;

      let life = (fx.getData('life') || 0) - delta;
      let frameTime = (fx.getData('frameTime') || 0) + delta;
      if (frameTime > 32) {
        frameTime = 0;
        let frame = (fx.getData('frame') || 1) + 1;
        if (frame > BANK_FX_FRAMES) frame = BANK_FX_FRAMES;
        fx.setData('frame', frame);
        fx.setTexture(`bank_fx_${frame}`);
      }

      fx.setData('life', life);
      fx.setData('frameTime', frameTime);
      fx.setAlpha(Math.max(0, life / 260) * 0.72);
      fx.scaleX *= 1.012;
      fx.scaleY *= 1.008;

      if (life <= 0) fx.destroy();
    });
  }

}
