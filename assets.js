"use strict";

const assetMap = Object.freeze({
  tile_high: "assets/tiles/tile_high.png",
  tile_normal: "assets/tiles/tile_normal.png",
  tile_low: "assets/tiles/tile_low.png",
  tile_path: "assets/tiles/tile_path.png",
  overlay_flood: "assets/tiles/overlay_flood.png",
  overlay_dry_texture: "assets/tiles/overlay_dry_texture.png",

  stone_fish_core: "assets/core/stone_fish_core.png",
  plot: "assets/core/plot.png",
  path_tile: "assets/core/path_tile.png",
  background: "assets/core/background.png",

  tower_crane_archer: "assets/towers/tower_crane_archer.png",
  tower_stonefish_eye: "assets/towers/tower_stonefish_eye.png",
  tower_seagrass_cannon: "assets/towers/tower_seagrass_cannon.png",
  tower_rune_stele: "assets/towers/tower_rune_stele.png",
  tower_water_lamp: "assets/towers/tower_water_lamp.png",
  tower_repair_table: "assets/towers/tower_repair_table.png",

  enemy_bubble: "assets/enemies/enemy_bubble.png",
  enemy_urchin: "assets/enemies/enemy_urchin.png",
  enemy_fog_spirit: "assets/enemies/enemy_fog_spirit.png",
  enemy_boss_ming: "assets/enemies/enemy_boss_ming.png",

  rune_feng: "assets/runes/rune_feng.png",
  rune_an: "assets/runes/rune_an.png",
  rune_zhen: "assets/runes/rune_zhen.png",
  rune_shui: "assets/runes/rune_shui.png",
  rune_he: "assets/runes/rune_he.png",
  rune_shi: "assets/runes/rune_shi.png",

  card_common: "assets/ui/card_common.png",
  card_rare: "assets/ui/card_rare.png",
  card_epic: "assets/ui/card_epic.png",
  card_legendary: "assets/ui/card_legendary.png",
  btn_ultimate_stonefish: "assets/ui/btn_ultimate_stonefish.png"
});

class AssetManager {
  constructor(manifest) {
    this.manifest = manifest;
    this.images = new Map();
    this.status = new Map();
  }

  preload() {
    const bust = "?v=" + Date.now(); // 缓存破坏，强制重新加载
    for (const [key, source] of Object.entries(this.manifest)) {
      const image = new Image();
      this.status.set(key, "loading");
      image.onload = () => this.status.set(key, "ready");
      image.onerror = () => this.status.set(key, "missing");
      image.src = source + bust;
      this.images.set(key, image);
    }
  }

  isReady(key) {
    const image = this.images.get(key);
    return this.status.get(key) === "ready" && image && image.naturalWidth > 0;
  }

  draw(ctx, key, x, y, width, height, options = {}) {
    if (!this.isReady(key)) return false;

    const image = this.images.get(key);
    const {
      anchorX = 0.5,
      anchorY = 0.5,
      alpha = 1,
      rotation = 0,
      flipX = false
    } = options;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(flipX ? -1 : 1, 1);
    ctx.drawImage(image, -width * anchorX, -height * anchorY, width, height);
    ctx.restore();
    return true;
  }
}

const assets = new AssetManager(assetMap);
assets.preload();

globalThis.assetMap = assetMap;
globalThis.assets = assets;
