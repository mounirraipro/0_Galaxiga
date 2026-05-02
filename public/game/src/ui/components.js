export const UI = {
  bg: 0x071225,
  bgDark: 0x020614,
  cyan: 0x7fe8ff,
  magenta: 0xff66d7,
  amber: 0xffd15c,
  green: 0x75ff9d,
  muted: 0x77869b,
  white: 0xffffff
};

export const LAYOUT = {
  margin: 24,
  gap: 12,
  headerHeight: 70,
  buttonHeight: 44,
  cardRadius: 0,
  contentWidth: 432
};

export const UI_TEXTURES = {
  button: 'ui_button_frame',
  card: 'ui_shop_card',
  panel: 'ui_panel_frame',
  chip: 'ui_currency_chip',
  nodeUnlocked: 'ui_node_unlocked',
  nodeCompleted: 'ui_node_completed',
  nodeLocked: 'ui_node_locked',
  campaignLevelPlate: 'ui_campaign_level_plate',
  shipSelectPlate: 'ui_ship_select_plate',
  upgradePowerCore: 'ui_upgrade_power_core',
  upgradeGunMounts: 'ui_upgrade_gun_mounts',
  upgradeEngineTuning: 'ui_upgrade_engine_tuning',
  upgradeBombRack: 'ui_upgrade_bomb_rack',
  upgradeArmorPlating: 'ui_upgrade_armor_plating',
  upgradeMagnetField: 'ui_upgrade_magnet_field'
};

export function loadUiTextures(scene) {
  scene.load.image(UI_TEXTURES.button, 'assets/ui/generated/button_frame.png');
  scene.load.image(UI_TEXTURES.card, 'assets/ui/generated/shop_card.png');
  scene.load.image(UI_TEXTURES.panel, 'assets/ui/generated/panel_frame.png');
  scene.load.image(UI_TEXTURES.chip, 'assets/ui/generated/currency_chip.png');
  scene.load.image(UI_TEXTURES.nodeUnlocked, 'assets/ui/generated/node_unlocked.png');
  scene.load.image(UI_TEXTURES.nodeCompleted, 'assets/ui/generated/node_completed.png');
  scene.load.image(UI_TEXTURES.nodeLocked, 'assets/ui/generated/node_locked.png');
  scene.load.image(UI_TEXTURES.campaignLevelPlate, 'assets/ui/generated/campaign_level_plate.png');
  scene.load.image(UI_TEXTURES.shipSelectPlate, 'assets/ui/generated/ship_select_plate.png');
  scene.load.image(UI_TEXTURES.upgradePowerCore, 'assets/ui/generated/upgrade_power_core.png');
  scene.load.image(UI_TEXTURES.upgradeGunMounts, 'assets/ui/generated/upgrade_gun_mounts.png');
  scene.load.image(UI_TEXTURES.upgradeEngineTuning, 'assets/ui/generated/upgrade_engine_tuning.png');
  scene.load.image(UI_TEXTURES.upgradeBombRack, 'assets/ui/generated/upgrade_bomb_rack.png');
  scene.load.image(UI_TEXTURES.upgradeArmorPlating, 'assets/ui/generated/upgrade_armor_plating.png');
  scene.load.image(UI_TEXTURES.upgradeMagnetField, 'assets/ui/generated/upgrade_magnet_field.png');
}

export function setDepth(nodes, depth) {
  nodes.forEach((node) => node.setDepth(depth));
}

export function panel(scene, x, y, w, h, options = {}) {
  const texture = options.texture || UI_TEXTURES.panel;
  if (scene.textures.exists(texture)) {
    const image = scene.add.image(x, y, texture);
    image.setDisplaySize(w, h);
    image.setAlpha(options.alpha ?? 0.92);
    if (options.depth !== undefined) image.setDepth(options.depth);
    return image;
  }
  const box = scene.add.rectangle(x, y, w, h, options.fill || UI.bg, options.alpha ?? 0.78);
  box.setStrokeStyle(options.strokeWidth ?? 1, options.stroke || UI.cyan, options.strokeAlpha ?? 0.36);
  if (options.depth !== undefined) box.setDepth(options.depth);
  return box;
}

export function headerBar(scene, title, subtitle, rightLabel, onRightClick) {
  const nodes = [];
  nodes.push(panel(scene, GAME_W_SAFE / 2, 47, GAME_W_SAFE - 28, 70, {
    fill: UI.bgDark,
    alpha: 0.76,
    stroke: UI.cyan,
    strokeAlpha: 0.32,
    depth: 40
  }));
  nodes.push(label(scene, 24, 22, title, {
    size: title.length > 12 ? 20 : 24,
    stroke: '#071225',
    strokeThickness: 5
  }).setDepth(41));
  const sub = label(scene, 25, 52, subtitle, { size: 12, color: '#b7d9ff' }).setDepth(41);
  nodes.push(sub);

  let action = null;
  if (rightLabel && onRightClick) {
    action = iconButton(scene, GAME_W_SAFE - 116, 24, 92, 36, rightLabel, onRightClick, {
      color: UI.magenta,
      size: 12
    });
    setDepth(action.nodes, 42);
    nodes.push(...action.nodes);
  }

  return {
    nodes,
    sub,
    action,
    setSubtitle(text) {
      sub.setText(text);
    }
  };
}

export function uiButton(scene, config) {
  return iconButton(
    scene,
    config.x,
    config.y,
    config.width,
    config.height ?? LAYOUT.buttonHeight,
    config.label,
    config.onClick,
    config
  );
}

export function card(scene, x, y, w, h, options = {}) {
  const texture = options.texture || UI_TEXTURES.card;
  const box = scene.textures.exists(texture)
    ? scene.add.image(x + w / 2, y + h / 2, texture).setDisplaySize(w, h).setAlpha(options.alpha ?? 0.92)
    : scene.add.rectangle(x + w / 2, y + h / 2, w, h, options.fill || UI.bg, options.alpha ?? 0.84)
      .setStrokeStyle(options.strokeWidth ?? 1, options.stroke || UI.cyan, options.strokeAlpha ?? 0.42);
  if (options.interactive) box.setInteractive({ useHandCursor: true });
  return box;
}

export function statChip(scene, x, y, title, value, options = {}) {
  const width = options.width || 132;
  const textRight = x + width / 2 - 22;
  const bg = panel(scene, x, y, options.width || 132, options.height || 54, {
    texture: UI_TEXTURES.chip,
    fill: UI.bgDark,
    alpha: 0.94,
    stroke: options.stroke || UI.amber,
    strokeAlpha: 0.42
  });
  const main = label(scene, textRight, y - 14, value, {
    size: options.valueSize || 16,
    color: options.valueColor || '#ffe08a',
    align: 'right'
  }).setOrigin(1, 0);
  const sub = label(scene, textRight, y + 10, title, {
    size: 11,
    color: '#b7d9ff',
    align: 'right'
  }).setOrigin(1, 0);
  return {
    bg,
    main,
    sub,
    nodes: [bg, main, sub],
    set(titleNext, valueNext) {
      sub.setText(titleNext);
      main.setText(valueNext);
    }
  };
}

export function label(scene, x, y, text, options = {}) {
  return scene.add.text(x, y, text, {
    fontFamily: options.family || 'monospace',
    fontSize: `${options.size || 13}px`,
    color: options.color || '#ffffff',
    align: options.align || 'left',
    wordWrap: options.width ? { width: options.width } : undefined,
    stroke: options.stroke || undefined,
    strokeThickness: options.strokeThickness || 0
  });
}

export function iconButton(scene, x, y, w, h, text, onClick, options = {}) {
  const color = options.color || UI.cyan;
  const texture = options.texture || UI_TEXTURES.button;
  const bg = scene.textures.exists(texture)
    ? scene.add.image(x + w / 2, y + h / 2, texture).setDisplaySize(w, h).setAlpha(0.95).setInteractive({ useHandCursor: true })
    : scene.add.rectangle(x + w / 2, y + h / 2, w, h, options.fill || 0x0b1a32, 0.88)
      .setStrokeStyle(options.strokeWidth ?? 2, color, options.strokeAlpha ?? 0.82)
      .setInteractive({ useHandCursor: true });
  const shine = scene.add.rectangle(x + w / 2, y + 3, Math.max(12, w - 28), 2, color, 0.24);
  const caption = label(scene, x + w / 2, y + h / 2, text, {
    size: options.size || 15,
    align: 'center',
    stroke: '#081020',
    strokeThickness: 4
  }).setOrigin(0.5);

  bg.on('pointerover', () => {
    if (bg.setFillStyle) bg.setFillStyle(0x12345e, 0.96);
    else bg.setAlpha(1);
    shine.setAlpha(0.72);
  });
  bg.on('pointerout', () => {
    if (bg.setFillStyle) bg.setFillStyle(options.fill || 0x0b1a32, 0.88);
    else bg.setAlpha(0.95);
    shine.setAlpha(0.35);
  });
  bg.on('pointerdown', onClick);
  return { bg, shine, caption, nodes: [bg, shine, caption] };
}

export function currencyPill(scene, x, y, value, subtext, options = {}) {
  const width = options.width || 150;
  const height = options.height || 54;
  const textRight = x + width / 2 - 30;
  const bg = panel(scene, x, y, width, height, {
    texture: UI_TEXTURES.chip,
    fill: 0x050b19,
    alpha: 0.94,
    stroke: UI.amber,
    strokeAlpha: 0.42
  });
  const main = label(scene, textRight, y - 14, `${value} PTS`, { size: options.valueSize || 14, color: '#ffe08a', align: 'right' }).setOrigin(1, 0);
  const sub = label(scene, textRight, y + 9, subtext, { size: options.subSize || 10, color: '#b7d9ff', align: 'right' }).setOrigin(1, 0);
  return {
    bg,
    main,
    sub,
    nodes: [bg, main, sub],
    set(valueNext, subNext) {
      main.setText(`${valueNext} PTS`);
      sub.setText(subNext);
    }
  };
}

export function progressPips(scene, x, y, count, filled, color = UI.cyan) {
  const nodes = [];
  for (let index = 0; index < count; index++) {
    const pip = scene.add.rectangle(x + index * 15, y, 10, 5, index < filled ? color : UI.muted, index < filled ? 0.95 : 0.45);
    nodes.push(pip);
  }
  return nodes;
}

const GAME_W_SAFE = 480;

export function toast(scene, message, x, y) {
  const text = label(scene, x, y, message, {
    size: 14,
    align: 'center',
    stroke: '#071225',
    strokeThickness: 5
  }).setOrigin(0.5).setDepth(50);
  scene.tweens.add({
    targets: text,
    y: y - 24,
    alpha: 0,
    duration: 900,
    ease: 'Quad.easeOut',
    onComplete: () => text.destroy()
  });
  return text;
}
