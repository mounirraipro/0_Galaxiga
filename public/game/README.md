# Galaxiga Phaser 4 Demo

This is a small browser demo using the generated Galaxiga-style assets.

## What it includes

- Animated player ship using 4-frame thrust loops
- 6 player palette ships, switchable with number keys 1–6
- 8 regular animated enemy ships
- 2 animated boss ships
- Auto-fire
- Enemy bullets
- Score, lives, and persistent upgrade economy
- Hangar menu with points, ship skins, and upgrade purchases
- 1000-sector space map with 10 visible sectors at a time, galaxy bands every 100 levels, and animated fog of war
- Upgrade side-pods appear when the player levels up
- Local Phaser 4 build included under `assets/vendor/` so the demo does not depend on a CDN

## Code structure

```text
src/main.js                 Phaser boot config
src/config/constants.js      Game constants, shop definitions, story copy
src/config/economy.js        Reward, cost, and level progression curves
src/levels/levelMaker.js     Deterministic mechanic-based generator for all 1000 sectors
src/state/playerState.js     Local save/profile helpers
src/ui/components.js         Reusable Phaser UI components
src/scenes/MenuScene.js      Hangar/shop menu
src/scenes/LevelMapScene.js  Scrollable sector map
src/scenes/StoryScene.js     Prologue
src/scenes/GameScene.js      Core shooter gameplay
```

## Level generation

`src/levels/levelMaker.js` builds every campaign sector from mechanics instead of hand-authored level files. The generator uses Galaxiga-style campaign pacing: level 1 has 5 waves, level 2 has 7, level 3 has 9, and later levels use 10 waves with a boss at the end of every stage. Normal waves enter from the screen edge, assemble into a formation, then peel off into selected dive attacks with aimed fire, rockets, lasers, rings, and barrages. It is deterministic, so `createLevelPlan(1000)` always returns the same sector 1000 plan while still allowing the whole campaign to scale.

Generated source sheets live under:

```text
assets/generated/enemy_sheets/enemy_sheet_01.png
assets/generated/enemy_sheets/enemy_sheet_02.png
assets/generated/enemy_sheets/enemy_sheet_03.png
assets/generated/enemy_sheets/enemy_sheet_04.png
assets/generated/sheets/attack_projectiles_sheet_alpha.png
assets/generated/sheets/ship_upgrades_sheet_alpha.png
```

## Run it locally

Because browsers block some local asset loading, run it through a local server:

```bash
cd galaxiga_phaser4_demo
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Controls

- Move: WASD, arrow keys, or drag/touch
- Fire: automatic
- Bomb: B or Space
- Return to map: Esc

## Asset notes

The original generated sheets were sliced into individual PNG frames:

```text
assets/player/player_01_01.png
assets/player/player_01_02.png
...
assets/enemies/enemy_001.png
assets/enemies/enemy_002.png
...
assets/enemies/enemy_100.png
```

The runtime uses 100 single-frame generated enemy sprites. The older full-size and small animated enemy folders were removed to avoid duplicate enemy asset sets.
