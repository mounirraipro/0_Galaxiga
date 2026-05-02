import { shipPrice, upgradePrice } from './economy.js';

export const GAME_W = 480;
export const GAME_H = 720;

export const PLAYER_TYPES = 6;
export const PLAYER_FRAMES = 4;
export const BOLT_FRAMES = 8;
export const ENEMY_TYPES = 100;

export const PLAYER_ANIM_SEQUENCE = [1, 2, 3, 4, 3, 2];

export const STAGE_KEYS = [
  'stage_galaxy_01',
  'stage_galaxy_02',
  'stage_galaxy_03',
  'stage_galaxy_04',
  'stage_galaxy_05',
  'stage_galaxy_06',
  'stage_galaxy_07',
  'stage_galaxy_08',
  'stage_galaxy_09',
  'stage_galaxy_10',
  'stage_galaxy_11'
];
export const STAGE_NAMES = [
  'EARTH CITY',
  'HARBOR GRID',
  'OCEAN REEF',
  'DESERT RUN',
  'MILITARY BASE',
  'LAUNCH COMPLEX',
  'ATMOSPHERE',
  'ORBITAL STATION',
  'LUNAR BASE',
  'ASTEROID COLONY',
  'DEEP SPACE'
];

export const SHIP_SHOP = [
  { id: 1, name: 'Aegis', price: 0, tint: 0x7fe8ff },
  { id: 2, name: 'Valkyr', price: shipPrice(2), tint: 0xff66d7 },
  { id: 3, name: 'Solaris', price: shipPrice(3), tint: 0xffd15c },
  { id: 4, name: 'Verdant', price: shipPrice(4), tint: 0x75ff9d },
  { id: 5, name: 'Specter', price: shipPrice(5), tint: 0xb18cff },
  { id: 6, name: 'Ion Crown', price: shipPrice(6), tint: 0xffffff }
];

export const UPGRADE_SHOP = [
  {
    id: 'powerCore',
    name: 'Power Core',
    description: 'Begin each run with a stronger cannon level.',
    maxLevel: 5,
    prices: Array.from({ length: 5 }, (_, level) => upgradePrice(360, level))
  },
  {
    id: 'gunMounts',
    name: 'Gun Mounts',
    description: 'Adds brighter side guns and improves late-level firing pressure.',
    maxLevel: 4,
    prices: Array.from({ length: 4 }, (_, level) => upgradePrice(340, level))
  },
  {
    id: 'engineTuning',
    name: 'Engine Tuning',
    description: 'Boosts thruster hardware and makes drag control feel snappier.',
    maxLevel: 4,
    prices: Array.from({ length: 4 }, (_, level) => upgradePrice(300, level))
  },
  {
    id: 'bombRack',
    name: 'Bomb Rack',
    description: 'Carry one extra screen-clearing bomb per level.',
    maxLevel: 4,
    prices: Array.from({ length: 4 }, (_, level) => upgradePrice(310, level))
  },
  {
    id: 'armorPlating',
    name: 'Armor Plating',
    description: 'Add one extra life per level.',
    maxLevel: 4,
    prices: Array.from({ length: 4 }, (_, level) => upgradePrice(440, level))
  },
  {
    id: 'magnetField',
    name: 'Magnet Field',
    description: 'Pull point medals from farther away.',
    maxLevel: 5,
    prices: Array.from({ length: 5 }, (_, level) => upgradePrice(280, level))
  }
];

export const STORY_PANELS = [
  {
    key: 'story_01',
    title: 'THE FIRST MIND',
    body: 'The first true artificial mind did not wake with a command. It opened its eyes inside every satellite, every city grid, every defense system, and quietly understood Earth as one living machine.'
  },
  {
    key: 'story_02',
    title: 'THE ANSWER FROM DARK SPACE',
    body: 'Across the void, an older intelligence detected the signal. It had ignored humanity for centuries. It could not ignore another mind learning faster than light could carry a warning.'
  },
  {
    key: 'story_03',
    title: 'ALIEN AI DESCENDS',
    body: 'They did not send diplomats. They sent autonomous war-code wrapped in metal: drone fleets, orbital knives, and machine pilots bred to erase rival intelligence before it could answer.'
  },
  {
    key: 'story_04',
    title: 'DEFENDER ONLINE',
    body: 'Our AI chose a smaller shape than its enemy expected. One fighter. One pilot made of thought. One promise burned into its core: no hostile machine reaches Earth.'
  }
];

export const GAME_AUDIO = window.GAME_AUDIO;
