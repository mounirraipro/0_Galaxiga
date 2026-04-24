# Galaxiga Phaser 4 Demo

This is a small browser demo using the generated Galaxiga-style assets.

## What it includes

- Animated player ship using 4-frame thrust loops
- 6 player palette ships, switchable with number keys 1–6
- 8 regular animated enemy ships
- 2 animated boss ships
- Auto-fire
- Enemy bullets
- Score, lives, and simple upgrade system
- Upgrade side-pods appear when the player levels up
- Local Phaser 4 build included under `assets/vendor/` so the demo does not depend on a CDN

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
- Switch player ship: 1, 2, 3, 4, 5, 6

## Asset notes

The original generated sheets were sliced into individual PNG frames:

```text
assets/player/player_01_01.png
assets/player/player_01_02.png
...
assets/enemy/enemy_01_01.png
assets/enemy/enemy_01_02.png
...
assets/enemy/boss_01_01.png
```

This makes the demo easier to use than a single packed sheet while you are still prototyping.
