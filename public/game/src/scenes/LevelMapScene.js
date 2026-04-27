import { ECONOMY, galaxyForLevel, visibleLevelWindow } from '../config/economy.js';
import { GAME_H, GAME_W } from '../config/constants.js';
import { loadProfile } from '../state/playerState.js';
import { card, label, loadUiTextures, panel, toast, uiButton, UI, UI_TEXTURES } from '../ui/components.js';

const LIST_TOP = 148;
const NODE_STEP = 50;

export default class LevelMapScene extends Phaser.Scene {
  constructor() {
    super('LevelMapScene');
    this.profile = null;
    this.scrollLevel = 1;
    this.dragStartY = 0;
    this.dragStartLevel = 1;
  }

  preload() {
    loadUiTextures(this);
    this.load.image('level_map_space', 'assets/ui/level_map_space.png');
  }

  create(data = {}) {
    this.profile = loadProfile();
    this.scrollLevel = Math.max(1, this.profile.unlockedLevel - 3);

    this.bg = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'level_map_space');
    this.bg.setTileScale(0.58, 0.58);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x020614, 0.54);

    this.routeGraphics = this.add.graphics().setDepth(5);
    this.levelLayer = this.add.group();
    this.createChrome();
    this.createInput();

    this.renderLevels();
    if (data.earned) {
      const stars = '*'.repeat(data.stars || 1);
      toast(this, `${stars} +${data.earned} PTS`, GAME_W / 2, GAME_H - 88);
    }
  }

  createChrome() {
    panel(this, GAME_W / 2, 48, GAME_W - 28, 74, {
      fill: UI.bgDark,
      alpha: 0.9,
      stroke: UI.cyan,
      strokeAlpha: 0.46,
      depth: 30
    });
    label(this, 26, 20, 'CAMPAIGN', {
      size: 24,
      stroke: '#071225',
      strokeThickness: 5
    }).setDepth(31);
    this.headerSub = label(this, 27, 52, '', {
      size: 12,
      color: '#b7d9ff'
    }).setDepth(31);

    const back = uiButton(this, {
      x: GAME_W - 124,
      y: 25,
      width: 98,
      height: 36,
      label: 'HANGAR',
      size: 12,
      color: UI.magenta,
      onClick: () => this.scene.start('MenuScene')
    });
    back.nodes.forEach((node) => node.setDepth(32));

    this.mapPanel = panel(this, GAME_W / 2, 379, GAME_W - 36, 558, {
      fill: UI.bgDark,
      alpha: 0.9,
      stroke: UI.cyan,
      strokeAlpha: 0.34,
      depth: 1
    });
    this.add.rectangle(GAME_W / 2, 379, GAME_W - 86, 514, 0x020614, 0.48).setDepth(2);

    this.galaxyTitle = label(this, GAME_W / 2, 104, '', {
      size: 15,
      align: 'center',
      color: '#ffe08a',
      stroke: '#020614',
      strokeThickness: 5
    }).setOrigin(0.5).setDepth(20);

    const up = uiButton(this, {
      x: GAME_W - 58,
      y: GAME_H - 204,
      width: 34,
      height: 34,
      label: '^',
      size: 17,
      color: UI.cyan,
      onClick: () => this.moveScroll(-8)
    });
    const down = uiButton(this, {
      x: GAME_W - 58,
      y: GAME_H - 160,
      width: 34,
      height: 34,
      label: 'v',
      size: 17,
      color: UI.cyan,
      onClick: () => this.moveScroll(8)
    });
    [...up.nodes, ...down.nodes].forEach((node) => node.setDepth(27));
  }

  createInput() {
    this.input.on('wheel', (_pointer, _objects, _dx, dy) => this.moveScroll(dy / 140));
    this.input.on('pointerdown', (pointer) => {
      this.dragStartY = pointer.y;
      this.dragStartLevel = this.scrollLevel;
    });
    this.input.on('pointermove', (pointer) => {
      if (!pointer.isDown) return;
      this.scrollLevel = this.clampScroll(this.dragStartLevel + (this.dragStartY - pointer.y) / 72);
      this.renderLevels();
    });
  }

  moveScroll(delta) {
    this.scrollLevel = this.clampScroll(this.scrollLevel + delta);
    this.renderLevels();
  }

  clampScroll(value) {
    return Phaser.Math.Clamp(value, 1, ECONOMY.maxLevel);
  }

  renderLevels() {
    this.levelLayer.clear(true, true);
    this.routeGraphics.clear();

    const levels = visibleLevelWindow(this.profile.unlockedLevel, this.scrollLevel);
    const galaxy = galaxyForLevel(levels[Math.floor(levels.length / 2)]);
    const points = levels.map((level, index) => this.levelPoint(index));

    this.drawRoute(points);
    levels.forEach((level, index) => this.drawLevel(level, points[index], index));

    this.headerSub.setText(`UNLOCKED SECTOR ${this.profile.unlockedLevel}`);
    this.galaxyTitle.setText(galaxy.label);
  }

  drawLevel(level, point, index) {
    const completedStars = this.profile.completedLevels[level] || 0;
    const unlocked = level <= this.profile.unlockedLevel;
    const nearFuture = level <= this.profile.unlockedLevel + ECONOMY.levelUnlockBuffer;
    const hidden = !nearFuture;
    const selected = level === this.profile.unlockedLevel;
    const cardX = 48;
    const cardY = point.y - 22;
    const cardAlpha = hidden ? 0.42 : selected ? 0.98 : 0.78;
    const frame = card(this, cardX, cardY, 384, 44, {
      alpha: cardAlpha,
      interactive: unlocked,
      stroke: completedStars ? UI.amber : unlocked ? UI.cyan : UI.muted,
      strokeAlpha: selected ? 0.8 : 0.42
    }).setDepth(6);

    const nodeTexture = completedStars
      ? UI_TEXTURES.nodeCompleted
      : unlocked
        ? UI_TEXTURES.nodeUnlocked
        : UI_TEXTURES.nodeLocked;
    const node = this.add.image(point.x, point.y, nodeTexture).setDisplaySize(selected ? 54 : 48, selected ? 54 : 48).setDepth(9);
    node.setAlpha(hidden ? 0.54 : selected ? 1 : 0.82);

    const number = label(this, point.x, point.y - 6, `${level}`, {
      size: selected ? 14 : 12,
      align: 'center',
      color: hidden ? '#a6afc4' : '#ffffff',
      stroke: '#020614',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(10);

    const textX = 118;
    const status = unlocked ? (completedStars ? 'CLEARED' : selected ? 'NEXT TARGET' : 'OPEN') : hidden ? 'UNKNOWN' : 'LOCKED';
    const title = label(this, textX, point.y - 19, `SECTOR ${level}`, {
      size: 13,
      color: unlocked ? '#ffffff' : '#9aa6bc',
      stroke: '#020614',
      strokeThickness: 3
    }).setDepth(10);
    const sub = label(this, textX, point.y + 2, status, {
      size: 9,
      color: selected ? '#ffe08a' : unlocked ? '#8ff7ff' : '#7c8799'
    }).setDepth(10);
    const stars = this.drawStars(360, point.y - 2, completedStars, hidden);
    const action = label(this, 408, point.y - 8, unlocked ? 'PLAY' : '--', {
      size: 10,
      align: 'right',
      color: unlocked ? '#ffe08a' : '#667085',
      stroke: '#020614',
      strokeThickness: 3
    }).setOrigin(1, 0).setDepth(10);

    const nodes = [frame, node, number, title, sub, action, ...stars];

    const openLevel = () => {
      if (!unlocked) {
        toast(this, hidden ? 'UNKNOWN SECTOR' : 'CLEAR PRIOR SECTOR', GAME_W / 2, GAME_H - 88);
        return;
      }
      this.scene.start('GalaxigaDemo', { level });
    };
    frame.on('pointerdown', openLevel);
    node.setInteractive({ useHandCursor: unlocked }).on('pointerdown', openLevel);
    this.levelLayer.addMultiple(nodes);
  }

  levelPoint(index) {
    const y = LIST_TOP + index * NODE_STEP;
    return { x: 82, y };
  }

  drawRoute(points) {
    if (!points.length) return;
    this.routeGraphics.lineStyle(5, 0x030814, 0.82);
    this.routeGraphics.beginPath();
    points.forEach((point, index) => {
      if (index === 0) this.routeGraphics.moveTo(point.x, point.y);
      else this.routeGraphics.lineTo(point.x, point.y);
    });
    this.routeGraphics.strokePath();

    this.routeGraphics.lineStyle(2, UI.cyan, 0.32);
    this.routeGraphics.beginPath();
    points.forEach((point, index) => {
      if (index === 0) this.routeGraphics.moveTo(point.x, point.y);
      else this.routeGraphics.lineTo(point.x, point.y);
    });
    this.routeGraphics.strokePath();

  }

  drawStars(x, y, filled, hidden) {
    const nodes = [];
    for (let index = 0; index < 3; index++) {
      const star = this.add.star(x + index * 13, y, 5, 3, 5.5, index < filled ? UI.amber : UI.muted, hidden ? 0.18 : index < filled ? 0.96 : 0.36);
      star.setDepth(10);
      nodes.push(star);
    }
    return nodes;
  }

  update(_time, delta) {
    const dt = delta / 16.67;
    this.bg.tilePositionY -= 0.06 * dt;
  }
}
