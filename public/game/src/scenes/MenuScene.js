import { GAME_AUDIO, GAME_H, GAME_W, PLAYER_TYPES, SHIP_SHOP, UPGRADE_SHOP } from '../config/constants.js';
import { buyShip, buyUpgrade, loadProfile, selectShip } from '../state/playerState.js';
import { label as uiLabel, loadUiTextures, panel, progressPips, toast, uiButton, UI, UI_TEXTURES } from '../ui/components.js';

const CYAN = UI.cyan;
const MAGENTA = UI.magenta;
const AMBER = UI.amber;
const UPGRADE_ICON_TEXTURES = {
  powerCore: UI_TEXTURES.upgradePowerCore,
  gunMounts: UI_TEXTURES.upgradeGunMounts,
  engineTuning: UI_TEXTURES.upgradeEngineTuning,
  bombRack: UI_TEXTURES.upgradeBombRack,
  armorPlating: UI_TEXTURES.upgradeArmorPlating,
  magnetField: UI_TEXTURES.upgradeMagnetField
};

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
    this.activeTab = 'ships';
    this.profile = null;
    this.content = null;
  }

  preload() {
    loadUiTextures(this);
    this.load.image('menu_hangar', 'assets/ui/menu_hangar.png');
    this.load.image('ship_upgrades_sheet', 'assets/generated/sheets/ship_upgrades_sheet_alpha.png');
    for (let ship = 1; ship <= PLAYER_TYPES; ship++) {
      this.load.image(`player_${ship}_1`, `assets/player/player_${String(ship).padStart(2, '0')}_01.png`);
    }
  }

  create(data = {}) {
    this.profile = loadProfile();
    this.cameras.main.setBackgroundColor('#050713');

    this.add.image(GAME_W / 2, GAME_H / 2, 'menu_hangar').setDisplaySize(GAME_W, GAME_H);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x020614, 0.34);
    this.add.rectangle(GAME_W / 2, GAME_H - 168, GAME_W, 292, 0x020614, 0.44);
    this.add.line(GAME_W / 2, 336, 24, 0, GAME_W - 24, 0, CYAN, 0.18);

    this.add.text(24, 24, 'GALAXIGA', {
      fontFamily: 'monospace',
      fontSize: '38px',
      color: '#ffffff',
      stroke: '#08142c',
      strokeThickness: 6
    });
    this.add.text(27, 67, 'HANGAR COMMAND', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#9de8ff'
    });

    this.createScoreboard();

    if (data.earned) {
      this.flashToast(`+${data.earned} POINTS BANKED`);
    }

    this.preview = this.add.image(GAME_W / 2, 182, `player_${this.profile.selectedShip}_1`);
    this.preview.setScale(1.28);
    this.preview.setDepth(4);
    this.previewGlow = this.add.circle(GAME_W / 2, 185, 58, CYAN, 0.12).setDepth(3);
    this.previewGlow.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: [this.preview, this.previewGlow],
      y: '+=10',
      yoyo: true,
      repeat: -1,
      duration: 1300,
      ease: 'Sine.easeInOut'
    });
    this.upgradeHologram = this.add.image(GAME_W - 82, 170, 'ship_upgrades_sheet')
      .setCrop(0, 0, 512, 384)
      .setScale(0.16)
      .setAlpha(0.38)
      .setDepth(4);
    this.upgradeHologram.setBlendMode(Phaser.BlendModes.ADD);

    this.makeButton(24, 292, 202, 44, 'LEVEL MAP', () => this.startRun(), CYAN);
    this.makeButton(254, 292, 202, 44, 'PROLOGUE', () => this.scene.start('StoryScene'), MAGENTA);

    this.makeTab(28, 356, 'SHIPS', 'ships');
    this.makeTab(254, 356, 'UPGRADES', 'upgrades');

    this.content = this.add.group();
    this.refreshHeader();
    this.renderContent();
  }

  refreshHeader() {
    this.pointsValue.setText(`${this.profile.points}`);
    this.bestValue.setText(`${this.profile.highScore || 0}`);
    if (this.preview) this.preview.setTexture(`player_${this.profile.selectedShip}_1`);
  }

  createScoreboard() {
    const x = GAME_W - 118;
    const y = 28;
    panel(this, x + 58, y + 25, 116, 58, {
      fill: 0x050b19,
      alpha: 0.62,
      stroke: AMBER,
      strokeAlpha: 0.34
    });
    uiLabel(this, x, y, 'POINTS', {
      size: 10,
      color: '#ffe08a'
    });
    this.pointsValue = uiLabel(this, x + 110, y - 2, '0', {
      size: 17,
      color: '#ffffff',
      align: 'right',
      stroke: '#071225',
      strokeThickness: 4
    }).setOrigin(1, 0);
    uiLabel(this, x, y + 29, 'BEST', {
      size: 10,
      color: '#8fdfff'
    });
    this.bestValue = uiLabel(this, x + 110, y + 27, '0', {
      size: 12,
      color: '#b7d9ff',
      align: 'right',
      stroke: '#071225',
      strokeThickness: 3
    }).setOrigin(1, 0);
  }

  makeTab(x, y, label, tab) {
    const button = this.makeButton(x, y, 198, 36, label, () => {
      this.activeTab = tab;
      this.renderContent();
    }, tab === 'ships' ? CYAN : MAGENTA);
    button.bg.setAlpha(0.64);
    return button;
  }

  makeButton(x, y, w, h, label, onClick, color = CYAN) {
    const button = uiButton(this, {
      x,
      y,
      width: w,
      height: h,
      label,
      color,
      size: 16,
      onClick: () => {
      GAME_AUDIO.play('pickup', 70);
      onClick();
      }
    });
    return { bg: button.bg, text: button.caption };
  }

  renderContent() {
    this.content.clear(true, true);
    if (this.activeTab === 'ships') this.renderShips();
    else this.renderUpgrades();
    this.refreshHeader();
  }

  renderShips() {
    const cardW = 118;
    const cardH = 132;
    const startX = 43;
    const startY = 414;
    const colGap = 139;
    const rowGap = 142;
    SHIP_SHOP.forEach((ship, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = startX + col * colGap;
      const y = startY + row * rowGap;
      const cx = x + cardW / 2;
      const owned = this.profile.ownedShips.includes(ship.id);
      const selected = this.profile.selectedShip === ship.id;
      const canBuy = this.profile.points >= ship.price;

      const shipCard = this.add.image(cx, y + cardH / 2, UI_TEXTURES.shipSelectPlate)
        .setDisplaySize(cardW, cardH)
        .setInteractive({ useHandCursor: true });
      shipCard.setAlpha(owned ? 0.96 : 0.58);
      shipCard.setTint(selected ? 0xfff0c6 : owned ? 0xffffff : 0x697287);
      const rail = this.add.rectangle(cx, y + 8, cardW - 26, 2, selected ? AMBER : ship.tint, selected ? 0.95 : 0.45);
      const glow = this.add.circle(cx, y + 50, selected ? 38 : 30, ship.tint, selected ? 0.18 : 0.08);
      glow.setBlendMode(Phaser.BlendModes.ADD);
      const img = this.add.image(cx, y + 50, `player_${ship.id}_1`).setScale(0.49);
      img.setAlpha(owned ? 1 : 0.62);
      const name = this.add.text(cx, y + 92, ship.name, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#ffffff'
      }).setOrigin(0.5);
      const label = owned ? (selected ? 'ACTIVE' : 'SELECT') : `${ship.price} PTS`;
      const price = this.add.text(cx, y + 110, label, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: owned || canBuy ? '#9de8ff' : '#77869b'
      }).setOrigin(0.5);
      const pips = progressPips(this, cx - 15, y + cardH + 8, 3, owned ? 3 : canBuy ? 1 : 0, ship.tint);

      shipCard.on('pointerdown', () => {
        const result = owned ? selectShip(ship.id) : buyShip(ship.id);
        this.profile = result.profile;
        this.renderContent();
        this.flashToast(result.ok ? (owned ? 'SHIP SELECTED' : 'SKIN UNLOCKED') : 'NEED MORE POINTS');
      });
      this.content.addMultiple([shipCard, rail, glow, img, name, price, ...pips]);
    });
  }

  renderUpgrades() {
    UPGRADE_SHOP.forEach((upgrade, index) => {
      const y = 395 + index * 51;
      const level = this.profile.upgrades[upgrade.id] || 0;
      const maxed = level >= upgrade.maxLevel;
      const price = upgrade.prices[level] || 0;
      const canBuy = this.profile.points >= price;

      const rowBg = this.add.rectangle(GAME_W / 2, y + 22, GAME_W - 54, 46, 0x071225, maxed ? 0.74 : 0.58)
        .setInteractive({ useHandCursor: true });
      rowBg.setStrokeStyle(1, maxed ? AMBER : CYAN, maxed ? 0.62 : 0.24);
      const iconGlow = this.add.circle(52, y + 22, 26, maxed ? AMBER : CYAN, 0.08);
      iconGlow.setBlendMode(Phaser.BlendModes.ADD);
      const icon = this.add.image(52, y + 22, UPGRADE_ICON_TEXTURES[upgrade.id]).setDisplaySize(42, 42);
      icon.setAlpha(maxed || canBuy ? 1 : 0.62);
      const title = this.add.text(82, y + 6, `${upgrade.name}  ${level}/${upgrade.maxLevel}`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff'
      });
      const desc = this.add.text(82, y + 24, upgrade.description, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        color: '#b7d9ff',
        wordWrap: { width: 258 }
      });
      const meter = progressPips(this, GAME_W - 126, y + 10, upgrade.maxLevel, level, maxed ? AMBER : CYAN);
      const action = this.add.text(GAME_W - 48, y + 24, maxed ? 'MAX' : `${price}\nPTS`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: maxed || canBuy ? '#ffe08a' : '#77869b',
        align: 'center'
      }).setOrigin(1, 0.5);

      rowBg.on('pointerdown', () => {
        const result = buyUpgrade(upgrade.id);
        this.profile = result.profile;
        this.renderContent();
        this.flashToast(result.ok ? 'UPGRADE INSTALLED' : maxed ? 'ALREADY MAXED' : 'NEED MORE POINTS');
      });
      this.content.addMultiple([rowBg, iconGlow, icon, title, desc, action, ...meter]);
    });
  }

  startRun() {
    this.scene.start('LevelMapScene');
  }

  flashToast(message) {
    toast(this, message, GAME_W / 2, 262);
  }
}
