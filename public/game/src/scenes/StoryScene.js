import { GAME_AUDIO, GAME_W, GAME_H, STORY_PANELS } from '../config/constants.js';

export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
    this.panelIndex = 0;
    this.inputLocked = false;
  }

  preload() {
    STORY_PANELS.forEach((panel, index) => {
      this.load.image(panel.key, `assets/story/story_${String(index + 1).padStart(2, '0')}.png`);
    });
  }

  create() {
    this.cameras.main.setBackgroundColor('#050713');
    this.panelIndex = 0;
    this.inputLocked = false;

    this.image = this.add.image(GAME_W / 2, GAME_H / 2, STORY_PANELS[0].key).setDepth(0);
    this.image.setDisplaySize(GAME_W, GAME_H);

    this.vignetteTop = this.add.rectangle(GAME_W / 2, 52, GAME_W, 160, 0x030611, 0.6).setDepth(1);
    this.vignetteBottom = this.add.rectangle(GAME_W / 2, GAME_H - 132, GAME_W, 264, 0x030611, 0.78).setDepth(1);
    this.line = this.add.rectangle(GAME_W / 2, GAME_H - 258, GAME_W - 56, 2, 0x7fe8ff, 0.5).setDepth(2);

    this.eyebrow = this.add.text(26, 24, 'PROLOGUE', {
      fontSize: '13px',
      fontFamily: 'monospace',
      color: '#9de8ff'
    }).setDepth(2);

    this.title = this.add.text(26, GAME_H - 240, '', {
      fontSize: '22px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#070b18',
      strokeThickness: 5,
      wordWrap: { width: GAME_W - 52 }
    }).setDepth(2);

    this.body = this.add.text(26, GAME_H - 178, '', {
      fontSize: '14px',
      fontFamily: 'system-ui, sans-serif',
      color: '#d7eeff',
      lineSpacing: 5,
      wordWrap: { width: GAME_W - 52 }
    }).setDepth(2);

    this.prompt = this.add.text(GAME_W / 2, GAME_H - 30, 'TAP / SPACE TO CONTINUE', {
      fontSize: '12px',
      fontFamily: 'monospace',
      color: '#b6f3ff'
    }).setOrigin(0.5).setDepth(3);

    this.dots = STORY_PANELS.map((_, index) => {
      return this.add.circle(GAME_W / 2 - 27 + index * 18, GAME_H - 58, 4, 0xffffff, 0.35).setDepth(3);
    });

    this.scanline = this.add.rectangle(GAME_W / 2, -20, GAME_W, 2, 0x8ff7ff, 0.35).setDepth(4);
    this.scanline.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: this.scanline,
      y: GAME_H + 20,
      alpha: 0,
      repeat: -1,
      duration: 2300,
      ease: 'Sine.easeInOut'
    });

    this.tweens.add({
      targets: this.prompt,
      alpha: 0.35,
      yoyo: true,
      repeat: -1,
      duration: 760
    });

    this.input.on('pointerdown', () => this.advance());
    this.input.keyboard.on('keydown-SPACE', () => this.advance());
    this.input.keyboard.on('keydown-ENTER', () => this.advance());
    this.showPanel(0, true);
  }

  animatePanel(index) {
    this.tweens.killTweensOf(this.image);
    const paths = [
      { x: GAME_W / 2 - 10, y: GAME_H / 2 + 4, scale: 1.1 },
      { x: GAME_W / 2 + 12, y: GAME_H / 2 - 5, scale: 1.12 },
      { x: GAME_W / 2 - 8, y: GAME_H / 2 - 10, scale: 1.13 },
      { x: GAME_W / 2, y: GAME_H / 2 - 12, scale: 1.11 }
    ];
    const target = paths[index] || paths[0];
    this.image.setPosition(GAME_W / 2, GAME_H / 2);
    this.image.setDisplaySize(GAME_W, GAME_H);
    this.image.setScale(1.02);
    this.tweens.add({
      targets: this.image,
      x: target.x,
      y: target.y,
      scaleX: target.scale,
      scaleY: target.scale,
      duration: 9000,
      ease: 'Sine.easeInOut'
    });
  }

  showPanel(index, instant = false) {
    const panel = STORY_PANELS[index];
    this.image.setTexture(panel.key);
    this.animatePanel(index);
    this.title.setText(panel.title);
    this.body.setText(panel.body);
    this.dots.forEach((dot, dotIndex) => {
      dot.setFillStyle(dotIndex === index ? 0x7ff4ff : 0xffffff, dotIndex === index ? 0.95 : 0.28);
      dot.setScale(dotIndex === index ? 1.3 : 1);
    });

    if (instant) return;

    this.inputLocked = true;
    this.image.setAlpha(0);
    this.title.setAlpha(0);
    this.body.setAlpha(0);
    this.cameras.main.flash(180, 120, 220, 255);
    this.tweens.add({
      targets: [this.image, this.title, this.body],
      alpha: 1,
      duration: 360,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.inputLocked = false;
      }
    });
  }

  advance() {
    if (this.inputLocked) return;
    GAME_AUDIO.startPrologueMusic();
    GAME_AUDIO.play('story');

    if (this.panelIndex >= STORY_PANELS.length - 1) {
      this.inputLocked = true;
      GAME_AUDIO.play('start');
      GAME_AUDIO.stopPrologueMusic();
      this.cameras.main.fadeOut(420, 0, 0, 0);
      this.time.delayedCall(430, () => this.scene.start('GalaxigaDemo'));
      return;
    }

    this.panelIndex += 1;
    this.showPanel(this.panelIndex);
  }
}
