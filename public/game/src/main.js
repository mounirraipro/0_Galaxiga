import { GAME_W, GAME_H } from './config/constants.js';
import MenuScene from './scenes/MenuScene.js';
import LevelMapScene from './scenes/LevelMapScene.js';
import StoryScene from './scenes/StoryScene.js';
import GameScene from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#050713',
  pixelArt: true,
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: {
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [MenuScene, LevelMapScene, StoryScene, GameScene]
};

window.__galaxigaGame = new Phaser.Game(config);
