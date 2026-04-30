import { GAME_AUDIO, GAME_W, GAME_H, PLAYER_TYPES, PLAYER_FRAMES, BOLT_FRAMES, ENEMY_TYPES, PLAYER_ANIM_SEQUENCE, STAGE_KEYS } from '../config/constants.js';
import { levelReward, starsForScore } from '../config/economy.js';
import { createLevelPlan } from '../levels/levelMaker.js';
import { addRunPoints, loadProfile } from '../state/playerState.js';
import {
  clearBossHud as clearBossHudSystem,
  createEnemy as createEnemySystem,
  damageAllEnemiesWithBomb,
  hitEnemy as hitEnemySystem,
  launchWave,
  scheduleWaveEnemy,
  showSpawnWarning,
  startBossWarning,
  updateEnemies
} from '../systems/EnemySystem.js';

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
    this.startGraceMs = 4200;
    this.bombs = 3;
    this.baseUpgrade = 1;
    this.magnetLevel = 0;
    this.runLevel = 1;
    this.runFinished = false;
    this.stageIndex = 0;
    this.levelPlan = null;
    this.activeWave = null;
    this.activeWaveStartedAt = 0;
    this.nextDiveAt = 0;
    this.nextBossAddAt = 0;
    this.bossHpBar = null;
    this.bossHpFill = null;
    this.pendingWaveSpawns = 0;
    this.clearingStage = false;
    this.playerEntering = true;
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
      this.load.image(`enemy_${enemy}`, `assets/enemies/enemy_${String(enemy).padStart(3, '0')}.png`);
    }

    for (let frame = 1; frame <= BOLT_FRAMES; frame++) {
      this.load.image(
        `player_bolt_${frame}`,
        `assets/effects/player_bolt_${String(frame).padStart(2, '0')}.png`
      );
    }

    STAGE_KEYS.forEach((key) => {
      this.load.image(key, `assets/stage/${key}.png`);
    });

    ['pickup_power', 'pickup_full', 'pickup_bomb', 'medal_gold', 'medal_silver', 'bomb_ring'].forEach((key) => {
      this.load.image(key, `assets/stage/${key}.png`);
    });
    this.load.image('attack_projectiles_sheet', 'assets/generated/sheets/attack_projectiles_sheet_alpha.png');
  }

  create(data = {}) {
    this.resetRunState();
    const profile = loadProfile();
    this.runLevel = Math.max(1, data.level || 1);
    this.levelPlan = createLevelPlan(this.runLevel);
    this.shipType = profile.selectedShip || 1;
    this.baseUpgrade = Phaser.Math.Clamp(1 + (profile.upgrades.powerCore || 0), 1, 3);
    this.upgrade = this.baseUpgrade;
    this.lives = 3 + (profile.upgrades.armorPlating || 0);
    this.bombs = 3 + (profile.upgrades.bombRack || 0);
    this.magnetLevel = profile.upgrades.magnetField || 0;
    this.gunLevel = profile.upgrades.gunMounts || 0;
    this.engineLevel = profile.upgrades.engineTuning || 0;
    this.cameras.main.setBackgroundColor('#050713');
    GAME_AUDIO.startBattleMusic();
    const startStage = new URLSearchParams(window.location.search).get('stage');
    const startStageIndex = STAGE_KEYS.indexOf(`stage_${startStage}`);
    if (startStageIndex >= 0) {
      this.stageIndex = startStageIndex;
    } else {
      this.stageIndex = STAGE_KEYS.indexOf(this.levelPlan.stageKey);
      if (this.stageIndex < 0) this.stageIndex = (this.runLevel - 1) % STAGE_KEYS.length;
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
    this.player = this.physics.add.image(GAME_W / 2, GAME_H + 118, 'player_1_1');
    this.player.setDepth(10);
    this.player.setScale(0.78);
    this.player.body.setSize(26, 34);
    this.player.body.setOffset(51, 47);
    this.player.setCollideWorldBounds(true);
    this.player.setData('spawnGrace', true);
    this.player.body.enable = false;
    this.tweens.add({
      targets: this.player,
      y: GAME_H - 90,
      duration: 760,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.player.alpha = 1;
        this.playerEntering = false;
        this.player.body.enable = true;
        this.player.setData('spawnGrace', false);
      }
    });

    this.dragLine = this.add.graphics().setDepth(5);
    this.engineGlow = this.add.circle(this.player.x, this.player.y + 42, 15, 0x26ddff, 0.32).setDepth(6);
    this.engineGlow.setBlendMode(Phaser.BlendModes.ADD);

    this.leftPod = this.add.rectangle(0, 0, 10, 24, 0x45d9ff, 0.85).setDepth(9);
    this.rightPod = this.add.rectangle(0, 0, 10, 24, 0x45d9ff, 0.85).setDepth(9);
    this.leftEngine = this.add.circle(0, 0, 8, 0x6dffb8, 0.72).setDepth(8);
    this.rightEngine = this.add.circle(0, 0, 8, 0x6dffb8, 0.72).setDepth(8);
    this.leftGun = this.add.rectangle(0, 0, 6, 24, 0xffe36f, 0.92).setDepth(11);
    this.rightGun = this.add.rectangle(0, 0, 6, 24, 0xffe36f, 0.92).setDepth(11);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,ONE,TWO,THREE,FOUR,FIVE,SIX,SPACE,B');

    this.input.on('pointerdown', (pointer) => {
      GAME_AUDIO.startBattleMusic();
      if (this.clearingStage || this.playerEntering) return;
      this.setDragTarget(pointer);
    });
    this.input.on('pointermove', (pointer) => {
      if (this.clearingStage || this.playerEntering) return;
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

    this.launchWave(0);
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
  }

  setDragTarget(pointer) {
    if (this.clearingStage || this.playerEntering) return;
    this.dragTarget = {
      x: Phaser.Math.Clamp(pointer.x, 32, GAME_W - 32),
      y: Phaser.Math.Clamp(pointer.y, 80, GAME_H - 36)
    };
  }

  firePlayerBullets() {
    if (!this.player.active) return;
    GAME_AUDIO.play('shot', 90);

    const shots = [{ x: this.player.x, y: this.player.y - 50, vx: 0, tint: 0xffffff, scale: 0.23 }];
    const gunBonus = Math.min(2, this.gunLevel || 0);

    if (this.upgrade >= 2) {
      shots.push({ x: this.player.x - 23, y: this.player.y - 34, vx: -35, tint: 0xff66d7, scale: 0.19 });
      shots.push({ x: this.player.x + 23, y: this.player.y - 34, vx: 35, tint: 0xff66d7, scale: 0.19 });
    }

    if (this.upgrade >= 3) {
      shots.push({ x: this.player.x - 11, y: this.player.y - 56, vx: -90, tint: 0xffe36f, scale: 0.17 });
      shots.push({ x: this.player.x + 11, y: this.player.y - 56, vx: 90, tint: 0xffe36f, scale: 0.17 });
    }

    if (gunBonus >= 1) {
      shots.push({ x: this.player.x - 35, y: this.player.y - 22, vx: -12, tint: 0x70f4ff, scale: 0.14 });
      shots.push({ x: this.player.x + 35, y: this.player.y - 22, vx: 12, tint: 0x70f4ff, scale: 0.14 });
    }

    if (gunBonus >= 2 && this.upgrade >= 3) {
      shots.push({ x: this.player.x - 47, y: this.player.y - 10, vx: -72, tint: 0x6dffb8, scale: 0.13 });
      shots.push({ x: this.player.x + 47, y: this.player.y - 10, vx: 72, tint: 0x6dffb8, scale: 0.13 });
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
    return scheduleWaveEnemy(this, delay, config);
  }

  showSpawnWarning(delay, config) {
    return showSpawnWarning(this, delay, config);
  }

  launchWave(index = this.waveIndex) {
    return launchWave(this, index);
  }

  startBossWarning(wave) {
    return startBossWarning(this, wave);
  }

  createEnemy(config = {}) {
    return createEnemySystem(this, config);
  }

  clearBossHud() {
    return clearBossHudSystem(this);
  }


  hitEnemy(bullet, enemy) {
    return hitEnemySystem(this, bullet, enemy);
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

    damageAllEnemiesWithBomb(this);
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

  finishRun(forceClear = false, advanceToNext = false) {
    if (this.runFinished) return;
    this.runFinished = true;
    this.clearBossHud();
    const profile = loadProfile();
    const firstClear = !profile.completedLevels[this.runLevel];
    const stars = forceClear || this.score > 0 ? starsForScore(this.score, this.runLevel) : 0;
    const reward = stars > 0 ? levelReward(this.runLevel, stars, firstClear) : 0;
    const { earned } = addRunPoints(this.score, this.runLevel, stars, reward);
    GAME_AUDIO.stopBattleMusic();
    if (advanceToNext && stars > 0 && this.runLevel < 1000) {
      this.scene.start('GalaxigaDemo', {
        level: this.runLevel + 1,
        earned,
        previousLevel: this.runLevel,
        stars
      });
    } else {
      this.scene.start('LevelMapScene', { earned, level: this.runLevel, stars });
    }
  }

  checkLevelClear() {
    if (this.runFinished || this.clearingStage) return;
    const wavesCleared = this.levelPlan
      && this.waveIndex >= this.levelPlan.waves.length
      && this.pendingWaveSpawns === 0
      && this.enemies.countActive(true) === 0;
    if (!wavesCleared) return;
    this.startStageClearTransition();
  }

  startStageClearTransition() {
    if (this.clearingStage || this.runFinished) return;
    this.clearingStage = true;
    this.clearBossHud();
    this.dragTarget = null;
    this.flashText('SECTOR CLEAR');
    this.enemyBullets.getChildren().forEach((bullet) => bullet.destroy());
    this.pickups.getChildren().forEach((pickup) => pickup.destroy());
    this.player.setData('spawnGrace', true);
    this.player.body.enable = false;
    this.tweens.add({
      targets: this.player,
      y: -130,
      angle: 0,
      scaleX: 0.62,
      scaleY: 0.92,
      duration: 780,
      delay: 280,
      ease: 'Cubic.easeIn',
      onComplete: () => this.finishRun(true, true)
    });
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
    const totalWaves = this.levelPlan?.waves.length || 0;
    const clearedWaves = totalWaves ? Phaser.Math.Clamp(this.waveIndex, 1, totalWaves) : 0;
    this.statusText.setText(`SECTOR ${this.runLevel}  |  WAVE ${clearedWaves}/${totalWaves}  |  LVL ${this.upgrade}  |  LIVES ${this.lives}  |  BOMB ${this.bombs}`);
    if (this.bombLabel) this.bombLabel.setText(`B${this.bombs}`);
  }

  syncBody(gameObject) {
    if (gameObject.body && gameObject.body.updateFromGameObject) {
      gameObject.body.updateFromGameObject();
    }
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.stageBgA.y += 82 * dt;
    this.stageBgB.y += 82 * dt;
    if (this.stageBgA.y >= GAME_H / 2 + 1440) this.stageBgA.y = this.stageBgB.y - 1440;
    if (this.stageBgB.y >= GAME_H / 2 + 1440) this.stageBgB.y = this.stageBgA.y - 1440;

    const boardClear = this.pendingWaveSpawns === 0 && this.enemies.countActive(true) === 0;
    if (!this.clearingStage && boardClear && time >= this.nextWaveAt) {
      const launched = this.launchWave(this.waveIndex);
      this.waveIndex++;
      this.nextWaveAt = launched ? time + this.nextWaveAt : time + 2400;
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

    if (this.clearingStage || this.playerEntering) {
      this.dragTarget = null;
      this.dragPower = Phaser.Math.Linear(this.dragPower, this.clearingStage ? 1 : 0, 0.16);
      this.player.angle = Phaser.Math.Linear(this.player.angle, 0, 0.18);
    } else if (this.dragTarget) {
      const dx = this.dragTarget.x - this.player.x;
      const dy = this.dragTarget.y - this.player.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const engineResponsiveness = Phaser.Math.Clamp(0.83 - (this.engineLevel || 0) * 0.025, 0.72, 0.83);
      const follow = 1 - Math.pow(engineResponsiveness, delta / 16.67);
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
    const engineLevel = this.magnetLevel + this.baseUpgrade + (this.engineLevel || 0);
    this.leftEngine.setPosition(this.player.x - 20, this.player.y + 48);
    this.rightEngine.setPosition(this.player.x + 20, this.player.y + 48);
    this.leftEngine.setVisible(engineLevel >= 2);
    this.rightEngine.setVisible(engineLevel >= 2);
    this.leftEngine.setScale(0.72 + this.dragPower * 0.5 + engineLevel * 0.05);
    this.rightEngine.setScale(0.72 + this.dragPower * 0.5 + engineLevel * 0.05);
    this.leftEngine.setAlpha(0.28 + this.dragPower * 0.3);
    this.rightEngine.setAlpha(0.28 + this.dragPower * 0.3);
    this.leftGun.setPosition(this.player.x - 28, this.player.y - 20);
    this.rightGun.setPosition(this.player.x + 28, this.player.y - 20);
    this.leftGun.setVisible(this.baseUpgrade >= 2 || this.upgrade >= 3 || this.gunLevel > 0);
    this.rightGun.setVisible(this.baseUpgrade >= 2 || this.upgrade >= 3 || this.gunLevel > 0);
    this.leftGun.setScale(1, 0.8 + this.upgrade * 0.12 + (this.gunLevel || 0) * 0.08);
    this.rightGun.setScale(1, 0.8 + this.upgrade * 0.12 + (this.gunLevel || 0) * 0.08);
    this.engineGlow.setPosition(this.player.x, this.player.y + 43);
    this.engineGlow.setScale(0.82 + this.dragPower * 0.85, 0.62 + this.dragPower * 0.32);
    this.engineGlow.setAlpha(0.18 + this.dragPower * 0.22);
    updateEnemies(this, time, delta);
    this.checkLevelClear();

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

      const bulletKind = bullet.getData('kind') || '';
      if (bulletKind === 'rocket' && this.player.active) {
        const vx = bullet.getData('vx') || 0;
        const vy = bullet.getData('vy') || 0;
        const desired = Phaser.Math.Angle.Between(bullet.x, bullet.y, this.player.x, this.player.y);
        const current = Math.atan2(vy, vx);
        const turnRate = bullet.getData('turnRate') || 1.4;
        const deltaAngle = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));
        const nextAngle = current + Phaser.Math.Clamp(deltaAngle, -turnRate * dt, turnRate * dt);
        const speedNow = Math.min(bullet.getData('maxSpeed') || 250, Math.sqrt(vx * vx + vy * vy) + 70 * dt);
        bullet.setData('vx', Math.cos(nextAngle) * speedNow);
        bullet.setData('vy', Math.sin(nextAngle) * speedNow);
        bullet.rotation = nextAngle + Math.PI / 2;
        const frame = Math.floor((time / 72) % 4);
        if (bullet.setCrop) bullet.setCrop(frame * 170, 0, 170, 190);
      }

      bullet.x += (bullet.getData('vx') || 0) * dt;
      bullet.y += (bullet.getData('vy') || 240) * dt;
      if (bulletKind === 'orb' || bulletKind === 'pellet') {
        const pulse = 1 + Math.sin(time * 0.014 + (bullet.getData('phase') || 0)) * 0.22;
        bullet.setScale(pulse);
        if (bulletKind === 'orb') bullet.alpha = 0.78 + Math.sin(time * 0.02 + (bullet.getData('phase') || 0)) * 0.18;
      }
      if (bulletKind === 'laser') {
        bullet.setData('life', (bullet.getData('life') || 0) - delta);
        bullet.alpha = 0.45 + Math.sin(time * 0.03) * 0.22;
      }
      this.syncBody(bullet);

      if (bullet.y > GAME_H + 140 || bullet.x < -80 || bullet.x > GAME_W + 80 || (bullet.getData('life') || 1) <= 0) bullet.destroy();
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

  }

}
