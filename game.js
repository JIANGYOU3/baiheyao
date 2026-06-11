"use strict";

/* ===================================================================
 * 白鹤谣：石鱼镇江 — 第四阶段：丰年结算系统
 * =================================================================*/

/* ==================== 画布 ==================== */
var canvas = document.getElementById("gameCanvas");
var ctx = canvas.getContext("2d");
var W = 1280;
var H = 720;

/* ==================== 网格地形 ==================== */
var GRID = {
  cols: 15, rows: 9, cellW: 80, cellH: 76,
  get ox() { return (W - this.cols * this.cellW) / 2; },
  get oy() { return (H - this.rows * this.cellH) / 2; }
};
var CORE_COL = 7, CORE_ROW = 4;
var CORE = {
  col: CORE_COL, row: CORE_ROW,
  x: GRID.ox + CORE_COL * GRID.cellW + GRID.cellW / 2,
  y: GRID.oy + CORE_ROW * GRID.cellH + GRID.cellH / 2
};

function cellCenter(col, row) {
  return {
    col: col, row: row,
    x: GRID.ox + col * GRID.cellW + GRID.cellW / 2,
    y: GRID.oy + row * GRID.cellH + GRID.cellH / 2
  };
}

/* ---- 四条预设路径 ---- */
var PATH_CELLS = {
  west:  [[-1,4],[0,4],[1,4],[2,4],[2,3],[3,3],[4,3],[4,4],[5,4],[6,4],[7,4]],
  east:  [[15,4],[14,4],[13,4],[12,4],[12,5],[11,5],[10,5],[10,4],[9,4],[8,4],[7,4]],
  north: [[7,-1],[7,0],[7,1],[6,1],[6,2],[5,2],[5,3],[6,3],[7,3],[7,4]],
  south: [[8,9],[8,8],[8,7],[8,6],[8,5],[7,5],[7,4]]
};
var ENTRANCE_PATHS = {};
var keys = Object.keys(PATH_CELLS);
for (var ki = 0; ki < keys.length; ki++) {
  var kk = keys[ki], cells = PATH_CELLS[kk];
  ENTRANCE_PATHS[kk] = [];
  for (var ci = 0; ci < cells.length; ci++) {
    ENTRANCE_PATHS[kk].push(cellCenter(cells[ci][0], cells[ci][1]));
  }
}
var ENTRANCE_KEYS = keys;

var pathCellSet = {};
for (var ki2 = 0; ki2 < keys.length; ki2++) {
  var cl = PATH_CELLS[keys[ki2]];
  for (var ci2 = 0; ci2 < cl.length; ci2++) {
    pathCellSet[cl[ci2][0] + "," + cl[ci2][1]] = true;
  }
}
function isPathCell(col, row) { return !!pathCellSet[col + "," + row]; }
function isCoreZone(col, row) { return Math.abs(col - CORE_COL) <= 1 && Math.abs(row - CORE_ROW) <= 1; }

/* ---- 铭文候选点 ---- */
var runeCandidates = {
  "1,3": true, "3,1": true, "3,6": true, "5,0": true,
  "5,7": true, "8,1": true, "10,6": true, "12,2": true, "12,6": true
};
function isRuneCandidate(col, row) { return !!runeCandidates[col + "," + row]; }

/* ---- 铭文系统 ---- */
var RUNE_TYPES = {
  feng:  { char: "丰", name: "丰字铭文", effect: "部署单位击杀收益 +10%", color: "#f0b84d", weight: 3 },
  an:    { char: "安", name: "安字铭文", effect: "部署单位射程 +10%", color: "#63c8e6", weight: 3 },
  shui:  { char: "水", name: "水字铭文", effect: "水系单位伤害 +15%", color: "#4da6d9", weight: 3 },
  he:    { char: "鹤", name: "鹤字铭文", effect: "白鹤射手攻速 +15%", color: "#f8f1dc", weight: 2 },
  shi:   { char: "石", name: "石字铭文", effect: "石刻/石鱼单位伤害 +10%", color: "#74c96b", weight: 2 },
  zhen:  { char: "镇", name: "镇字铭文", effect: "攻击附带轻微减速", color: "#f5a623", weight: 1 }
};
var RUNE_WEIGHT_POOL = [];
for (var rk in RUNE_TYPES) {
  var rt = RUNE_TYPES[rk];
  for (var wi = 0; wi < rt.weight; wi++) RUNE_WEIGHT_POOL.push(rk);
}
var MAX_RUNES = 3;

function getRandomRuneType() { return RUNE_WEIGHT_POOL[Math.floor(Math.random() * RUNE_WEIGHT_POOL.length)]; }
function isRuneActive(tile) {
  if (!tile.runeRevealed || !tile.runeType) return false;
  if (tile.type === "low" && state.waterLevel === "flood") return false;
  return true;
}

/* ---- 地块类型定义 ---- */
var lowCandidates = { "1,3": true, "3,1": true, "3,6": true, "5,0": true, "5,7": true, "6,7": true, "8,1": true, "10,6": true, "12,2": true, "12,6": true };
function getTileType(col, row, isPath, isCore) {
  if (isPath) return "path";
  if (isCore) return "core";
  if (lowCandidates[col + "," + row]) return "low";
  var dist = Math.abs(col - CORE_COL) + Math.abs(row - CORE_ROW);
  if (dist >= 6) return "high";
  return "normal";
}

/* ---- 生成地块 ---- */
var tiles = [];
var BUILD_SITES = [];
for (var row = 0; row < GRID.rows; row++) {
  for (var col = 0; col < GRID.cols; col++) {
    var p = cellCenter(col, row);
    var _ip = isPathCell(col, row), _ic = isCoreZone(col, row);
    var tp = getTileType(col, row, _ip, _ic);
    var cb = (tp === "high" || tp === "normal" || tp === "low");
    var tile = {
      id: "t" + col + "_" + row, col: col, row: row, x: p.x, y: p.y,
      type: tp, canBuild: cb, built: false, tower: null,
      isRuneCandidate: (!_ip && !_ic && isRuneCandidate(col, row)),
      runeType: null, runeRevealed: false
    };
    tiles.push(tile);
    if (tile.canBuild) BUILD_SITES.push(tile);
  }
}

/* ==================== 塔类型 ==================== */
var TOWER_TYPES = {
  crane: {
    name: "白鹤射手", glyph: "鹤", key: "crane",
    cost: 50, damage: 20, range: 150, cooldown: 0.55,
    projSpeed: 420, color: "#fff4c7", isWaterUnit: false
  },
  seagrass: {
    name: "海草炮", glyph: "草", key: "seagrass",
    cost: 60, damage: 16, range: 130, cooldown: 0.90,
    projSpeed: 320, color: "#74c96b", isWaterUnit: true
  }
};

/* ==================== 水位系统 ==================== */
var WATER_LABELS = { dry: "枯水显碑", normal: "平水安澜", flood: "涨水淹台" };
var WATER_DISPLAY = { dry: "枯水", normal: "平水", flood: "涨水" };
var WATER_POOL = ["dry", "normal", "flood"];

function getWaterDamageMod(towerType) {
  if (!towerType.isWaterUnit) return 1.0;
  var wl = state.waterLevel;
  if (wl === "dry") return 0.80;
  if (wl === "normal") return 1.10;
  if (wl === "flood") return 1.15;
  return 1.0;
}
function canPlaceTower(site, towerType) {
  if (!site || site.built) return { ok: false, reason: "此处已被占用" };
  if (site.type === "path" || site.type === "core") return { ok: false, reason: "此处不可部署" };
  if (site.type === "low" && state.waterLevel === "flood" && !towerType.isWaterUnit)
    return { ok: false, reason: "涨水期低地被淹，非水系单位无法部署" };
  return { ok: true, reason: "" };
}
function isTowerActive(tower) {
  var site = tower.site;
  if (site.type !== "low") return true;
  if (state.waterLevel === "flood" && !tower.towerType.isWaterUnit) return false;
  return true;
}

/* ---- 铭文效果 ---- */
function getTowerRange(tower) { var b = tower.towerType.range; if (tower.site.runeType === "an" && isRuneActive(tower.site)) b *= 1.10; return b; }
function getTowerDamage(tower) { var b = tower.towerType.damage * getWaterDamageMod(tower.towerType); if (tower.site.runeType === "shui" && isRuneActive(tower.site) && tower.towerType.isWaterUnit) b *= 1.15; if (tower.site.runeType === "shi" && isRuneActive(tower.site)) b *= 1.10; return b; }
function getTowerCooldown(tower) { var b = tower.towerType.cooldown; if (tower.site.runeType === "he" && isRuneActive(tower.site) && tower.towerType.key === "crane") b *= 0.87; return b; }
function getTowerKillReward(tower, enemy) { var r = enemy.reward; if (tower.site.runeType === "feng" && isRuneActive(tower.site)) r = Math.ceil(r * 1.10); return r; }

/* ==================== 评分系统 ==================== */
var HARVEST_RATINGS = {
  ping:    { name: "平年", desc: "封印勉强稳住，江水仍有余乱。", min: 0 },
  xiaofeng:{ name: "小丰年", desc: "石鱼微光重现，江水趋于平稳。", min: 40 },
  feng:    { name: "丰年", desc: "石鱼出水，江安岁丰。", min: 60 },
  dafeng:  { name: "大丰年", desc: "碑文尽亮，白鹤巡江，水脉归宁。", min: 80 },
  rui:     { name: "瑞年", desc: "四水归心，石鱼显圣，白鹤梁封印进入极盛状态。", min: 95 }
};

function getUsedRuneCount() {
  var count = 0;
  for (var i = 0; i < state.towers.length; i++) {
    var tw = state.towers[i];
    if (tw.site.runeRevealed && tw.site.runeType && isRuneActive(tw.site)) count++;
  }
  return count;
}

function formatWaterHistory(hist) {
  if (!hist || hist.length === 0) return "无";
  var display = { dry: "枯水", normal: "平水", flood: "涨水" };
  var arr = [];
  for (var i = 0; i < hist.length; i++) arr.push(display[hist[i]] || hist[i]);
  return arr.join(" → ");
}

function calculateHarvestScore() {
  var s = state.stats;
  var score = 0;
  // 封印值（40分）
  score += Math.min(40, Math.floor((s.finalSealHp / INITIAL_SEAL) * 40));
  // 击败敌人（20分）
  score += Math.min(20, s.killedEnemies * 2);
  // 守住波次（15分）
  score += Math.min(15, s.wavesCleared * 5);
  // 铭文利用（10分）
  score += Math.min(10, s.usedRuneCount * 3);
  // 剩余金币（5分）
  score += Math.min(5, Math.floor(s.remainingGold / 20));
  // 漏怪扣分（-15分）
  score -= Math.min(15, s.enemiesReachedCore * 3);
  return Math.max(0, Math.min(100, score));
}

function getHarvestRating(score) {
  var keys = ["ping", "xiaofeng", "feng", "dafeng", "rui"];
  var result = HARVEST_RATINGS.ping;
  for (var i = keys.length - 1; i >= 0; i--) {
    var r = HARVEST_RATINGS[keys[i]];
    if (score >= r.min) { result = r; break; }
  }
  return result;
}

/* ==================== 游戏参数 ==================== */
var INITIAL_GOLD = 120;
var INITIAL_SEAL = 100;
var TOTAL_WAVES  = 3;
var ENEMY_BUBBLE = { hp: 50, speed: 70, reward: 10, sealDamage: 10, radius: 14 };
var WAVE_DEFS = [
  { count: 5,  name: "第 1 浪 · 江潮初涌" },
  { count: 8,  name: "第 2 浪 · 暗流涌动" },
  { count: 12, name: "第 3 浪 · 惊涛拍岸" }
];

/* ==================== UI 引用 ==================== */
var ui = {
  gold:       document.getElementById("goldValue"),
  seal:       document.getElementById("sealValue"),
  wave:       document.getElementById("waveValue"),
  totalWaves: document.getElementById("totalWaves"),
  waterText:  document.getElementById("waterText"),
  status:     document.getElementById("statusText"),
  message:    document.getElementById("messageBar"),
  startBtn:   document.getElementById("startButton"),
  restartBtn: document.getElementById("restartButton"),
  startOverlay:  document.getElementById("startOverlay"),
  toast:      document.getElementById("toast"),
  craneBtn:   document.getElementById("towerBtnCrane"),
  seaBtn:     document.getElementById("towerBtnSeagrass"),
  waveBtn:    document.getElementById("waveButton"),
  waveHint:   document.getElementById("waveHint"),
  runeTooltip:       document.getElementById("runeTooltip"),
  runeTooltipChar:   document.getElementById("runeTooltipChar"),
  runeTooltipName:   document.getElementById("runeTooltipName"),
  runeTooltipEffect: document.getElementById("runeTooltipEffect"),
  runeTooltipStatus: document.getElementById("runeTooltipStatus")
};

/* ==================== 状态 ==================== */
var state = null;
var effects = [];
var lastTime = 0;
var toastTimer = null;
var msgTimer = null;
var hoverTile = null;

function initState() {
  return {
    running: false, paused: false, ended: false,
    gold: INITIAL_GOLD, seal: INITIAL_SEAL,
    waveIndex: -1, waveActive: false,
    wavePreview: false, previewTimer: 0,
    spawnQueue: [], spawnTimer: 0,
    enemies: [], towers: [], projectiles: [],
    activeEntrance: null,
    nextActiveEntrance: null,
    selectedTower: "crane",
    waterLevel: "normal",
    revealedRuneCount: 0,
    runeRevealedThisWave: false,
    elapsed: 0,
    stats: {
      killedEnemies: 0,
      enemiesReachedCore: 0,
      towersBuilt: 0,
      waterLevelHistory: [],
      revealedRuneCount: 0,
      usedRuneCount: 0,
      remainingGold: 0,
      finalSealHp: 0,
      wavesCleared: 0
    },
    resultData: null
  };
}

function resetGame() {
  state = initState();
  tiles.forEach(function(t) { t.built = false; t.tower = null; t.runeType = null; t.runeRevealed = false; });
  effects = [];
  hoverTile = null;
  selectTower("crane");
  ui.startOverlay.classList.add("visible");
  ui.runeTooltip.classList.add("hidden");
  ui.waveBtn.disabled = true;
  ui.waveHint.textContent = "先开启封印阵";
  ui.status.textContent = "待命";
  ui.waterText.textContent = WATER_DISPLAY[state.waterLevel];
  setMsg("等待守印人开启封印阵");
  updateUI();
}

/* ==================== 循环 ==================== */
function gameLoop(now) {
  if (lastTime === 0) lastTime = now;
  var dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (state.running && !state.paused && !state.ended) {
    state.elapsed += dt;
    update(dt);
  }
  draw();
  requestAnimationFrame(gameLoop);
}

function update(dt) {
  if (state.wavePreview) previewUpdate(dt);
  spawnUpdate(dt);
  enemyUpdate(dt);
  towerUpdate(dt);
  projUpdate(dt);
  effectUpdate(dt);
  waveEndCheck();
}

/* ==================== 生成 ==================== */
function spawnUpdate(dt) {
  if (!state.waveActive || !state.spawnQueue.length) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  var entry = state.spawnQueue.shift();
  if (!entry.pause) spawnEnemy(state.activeEntrance);
  state.spawnTimer = entry.delay;
}
function spawnEnemy(key) {
  var path = ENTRANCE_PATHS[key];
  state.enemies.push({
    x: path[0].x, y: path[0].y,
    hp: ENEMY_BUBBLE.hp, maxHp: ENEMY_BUBBLE.hp,
    speed: ENEMY_BUBBLE.speed, reward: ENEMY_BUBBLE.reward,
    sealDmg: ENEMY_BUBBLE.sealDamage, radius: ENEMY_BUBBLE.radius,
    path: path, pathIdx: 1, dead: false,
    pulse: Math.random() * Math.PI * 2,
    slowFactor: 1, slowTimer: 0
  });
}

/* ==================== 敌人移动 ==================== */
function enemyUpdate(dt) {
  for (var i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i];
    if (e.dead) { state.enemies.splice(i, 1); continue; }
    var tgt = e.path[e.pathIdx];
    if (!tgt) {
      e.dead = true;
      state.stats.enemiesReachedCore++;
      state.seal = Math.max(0, state.seal - e.sealDmg);
      effect(CORE.x, CORE.y, "#e97865", 40);
      toast("水祟撞到石鱼石，封印 -" + e.sealDmg);
      updateUI();
      if (state.seal <= 0) endGame(false);
      continue;
    }
    if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slowFactor = 1; }
    var spd = e.speed * e.slowFactor;
    var dx = tgt.x - e.x, dy = tgt.y - e.y;
    var d = Math.hypot(dx, dy), mv = spd * dt;
    if (d <= mv) { e.x = tgt.x; e.y = tgt.y; e.pathIdx++; }
    else { e.x += (dx / d) * mv; e.y += (dy / d) * mv; }
    e.pulse += dt * 3;
  }
}

/* ==================== 塔攻击 ==================== */
function towerUpdate(dt) {
  for (var i = 0; i < state.towers.length; i++) {
    var tw = state.towers[i];
    if (!isTowerActive(tw)) continue;
    tw.cd -= dt;
    var best = null, bestP = -1, range = getTowerRange(tw);
    for (var j = 0; j < state.enemies.length; j++) {
      var e = state.enemies[j]; if (e.dead) continue;
      var d = Math.hypot(e.x - tw.x, e.y - tw.y);
      if (d <= range) { var pp = e.pathIdx * 1000 - d; if (pp > bestP) { bestP = pp; best = e; } }
    }
    if (!best) continue;
    tw.angle = Math.atan2(best.y - tw.y, best.x - tw.x);
    if (tw.cd <= 0) { fire(tw, best); tw.cd = getTowerCooldown(tw); }
  }
}
function fire(tw, tgt) {
  var a = Math.atan2(tgt.y - tw.y, tgt.x - tw.x);
  state.projectiles.push({
    x: tw.x + Math.cos(a) * 18, y: tw.y + Math.sin(a) * 18,
    target: tgt, speed: tw.towerType.projSpeed,
    damage: getTowerDamage(tw), color: tw.towerType.color,
    isSeagrass: tw.towerType.isWaterUnit, sourceTower: tw,
    dead: false, trail: []
  });
}
function projUpdate(dt) {
  for (var i = state.projectiles.length - 1; i >= 0; i--) {
    var p = state.projectiles[i];
    if (p.dead) { state.projectiles.splice(i, 1); continue; }
    var t = p.target; if (!t || t.dead) { p.dead = true; continue; }
    var dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), mv = p.speed * dt;
    p.trail.push({ x: p.x, y: p.y, life: 0.15 }); if (p.trail.length > 6) p.trail.shift();
    if (d <= mv + t.radius) { p.x = t.x; p.y = t.y; hit(p, t); p.dead = true; }
    else { p.x += (dx / d) * mv; p.y += (dy / d) * mv; }
    for (var k = p.trail.length - 1; k >= 0; k--) { p.trail[k].life -= dt; if (p.trail[k].life <= 0) p.trail.splice(k, 1); }
  }
}
function hit(p, e) {
  if (e.dead) return;
  e.hp -= p.damage;
  effect(e.x, e.y, "#fff4c7", 16);
  if (p.sourceTower && p.sourceTower.site.runeType === "zhen" && isRuneActive(p.sourceTower.site)) { e.slowFactor = 0.80; e.slowTimer = 1.5; }
  if (e.hp <= 0) {
    e.dead = true;
    state.stats.killedEnemies++;
    var reward = getTowerKillReward(p.sourceTower, e);
    state.gold += reward;
    effect(e.x, e.y, "#ffd36a", e.radius * 2);
    updateUI();
  }
}

/* ==================== 特效 ==================== */
function effect(x, y, color, r) { effects.push({ x: x, y: y, color: color, r: r, life: 0.35 }); }
function effectUpdate(dt) { for (var i = effects.length - 1; i >= 0; i--) { effects[i].life -= dt; if (effects[i].life <= 0) effects.splice(i, 1); } }

/* ==================== 铭文显露 ==================== */
function revealRuneSpot(reason) {
  if (state.revealedRuneCount >= MAX_RUNES) return;
  var candidates = [];
  for (var i = 0; i < tiles.length; i++) {
    var t = tiles[i];
    if (t.isRuneCandidate && !t.runeRevealed && t.type !== "path" && t.type !== "core") candidates.push(t);
  }
  if (candidates.length === 0) return;
  var chosen = candidates[Math.floor(Math.random() * candidates.length)];
  chosen.runeType = getRandomRuneType(); chosen.runeRevealed = true;
  state.revealedRuneCount++; state.runeRevealedThisWave = true;
  var rt = RUNE_TYPES[chosen.runeType];
  toast("石刻显露：发现『" + rt.char + "』字铭文");
  setMsg("石刻显露：『" + rt.char + "』" + rt.name + " — " + rt.effect, 2500);
  effect(chosen.x, chosen.y, rt.color, 40);
}
function tryRevealFromDry() {
  if (state.waterLevel !== "dry") return;
  if (state.revealedRuneCount >= MAX_RUNES || state.runeRevealedThisWave) return;
  if (Math.random() < 0.5) revealRuneSpot("dry");
}

/* ==================== 波次 & 水位 ==================== */
function waveEndCheck() {
  if (!state.waveActive || state.spawnQueue.length || state.enemies.length) return;
  state.waveActive = false;
  state.stats.wavesCleared++;
  // 提前预示下一波进攻路线
  if (state.waveIndex < TOTAL_WAVES - 1) {
    state.nextActiveEntrance = ENTRANCE_KEYS[Math.floor(Math.random() * ENTRANCE_KEYS.length)];
    var entranceNames = { north: "北·寒潮口", south: "南·洪峰口", west: "西·泥沙口", east: "东·江雾口" };
    setMsg(entranceNames[state.nextActiveEntrance] + " 预测来犯！请抓紧部署防御...");
  } else {
    state.nextActiveEntrance = null;
  }
  ui.waveBtn.disabled = false;
  ui.waveHint.textContent = state.waveIndex < TOTAL_WAVES - 1 ? "第 " + (state.waveIndex + 2) + " 浪已就绪" : "最后一浪已过";
  ui.status.textContent = "第 " + (state.waveIndex + 1) + " 浪平息";
  toast("守住第 " + (state.waveIndex + 1) + " 浪！");
  if (state.waveIndex === 1 && state.revealedRuneCount < MAX_RUNES) revealRuneSpot("wave");
  if (state.waveIndex >= TOTAL_WAVES - 1) endGame(true);
}

function previewUpdate(dt) {
  state.previewTimer -= dt;
  ui.waveHint.textContent = "敌人将在 " + Math.ceil(state.previewTimer) + " 秒后到达...";
  if (state.previewTimer <= 0) { startWaveSpawning(); }
}

function startWaveSpawning() {
  state.wavePreview = false;
  state.waveActive = true;
  var wd = WAVE_DEFS[state.waveIndex];
  state.spawnQueue = [];
  for (var i = 0; i < wd.count; i++) state.spawnQueue.push({ delay: i === 0 ? 0.3 : 0.7 });
  state.spawnTimer = 0;
  ui.waveHint.textContent = "水祟正在逼近...";
  toast(wd.name);
  updateUI();
}

function nextWave() {
  if (!state.running || state.ended || state.waveActive || state.wavePreview || state.waveIndex >= TOTAL_WAVES - 1) return;
  state.waveIndex++;
  state.wavePreview = true;
  state.previewTimer = 3.0;
  state.runeRevealedThisWave = false;
  // 使用提前预示好的进攻方向
  state.activeEntrance = state.nextActiveEntrance;
  state.nextActiveEntrance = null;
  if (state.waveIndex === 2) {
    var oldWl = state.waterLevel, newWl;
    do { newWl = WATER_POOL[Math.floor(Math.random() * WATER_POOL.length)]; } while (newWl === oldWl && WATER_POOL.length > 1);
    state.waterLevel = newWl;
    state.stats.waterLevelHistory.push(newWl);
    ui.waterText.textContent = WATER_DISPLAY[newWl];
    toast("水位变化：" + WATER_LABELS[newWl]);
    setMsg("水位变化：" + WATER_LABELS[newWl], 2000);
    for (var i = 0; i < state.towers.length; i++) { if (!isTowerActive(state.towers[i])) setMsg("注意：" + state.towers[i].towerType.name + "被涨水淹没，暂时失效", 2000); }
    tryRevealFromDry();
  }
  var wd = WAVE_DEFS[state.waveIndex];
  ui.waveBtn.disabled = true;
  ui.waveHint.textContent = "敌人将在 " + Math.ceil(state.previewTimer) + " 秒后到达...";
  ui.status.textContent = wd.name;
  var entranceNames = { north: "北·寒潮口", south: "南·洪峰口", west: "西·泥沙口", east: "东·江雾口" };
  setMsg("\u26A0 " + entranceNames[state.activeEntrance] + " 即将来犯！抓紧部署防御...", 0);
  toast(entranceNames[state.activeEntrance] + " 即将来犯！");
  updateUI();
}

/* ==================== 结束判定 + 结算 ==================== */
function endGame(win) {
  state.ended = true; state.running = false; state.waveActive = false; ui.waveBtn.disabled = true;
  // 填充结算统计数据
  state.stats.finalSealHp = state.seal;
  state.stats.remainingGold = state.gold;
  state.stats.revealedRuneCount = state.revealedRuneCount;
  state.stats.usedRuneCount = getUsedRuneCount();
  if (state.stats.waterLevelHistory.length === 0) state.stats.waterLevelHistory.push(state.waterLevel);

  var result = { victory: win };
  if (win) {
    var score = calculateHarvestScore();
    var rating = getHarvestRating(score);
    result.title = "石鱼出水，江安岁丰";
    result.subtitle = "白鹤梁封印暂时稳定";
    result.ratingName = rating.name;
    result.ratingDesc = rating.desc;
    result.score = score;
    result.finalSeal = state.seal;
    result.killed = state.stats.killedEnemies;
    result.leaked = state.stats.enemiesReachedCore;
    result.built = state.stats.towersBuilt;
    result.revealed = state.stats.revealedRuneCount;
    result.usedRunes = state.stats.usedRuneCount;
    result.waterHistory = formatWaterHistory(state.stats.waterLevelHistory);
    result.remainingGold = state.gold;
  } else {
    result.title = "封印失守，江潮复乱";
    result.subtitle = "江底灾厄冲破了石鱼封印";
    result.wavesHeld = Math.max(1, state.waveIndex + 1);
    result.killed = state.stats.killedEnemies;
    result.leaked = state.stats.enemiesReachedCore;
    result.built = state.stats.towersBuilt;
    result.revealed = state.stats.revealedRuneCount;
    result.waterHistory = formatWaterHistory(state.stats.waterLevelHistory);
    result.failComment = "石鱼灵眼暗淡，江潮重新失序。";
  }
  state.resultData = result;
  ui.status.textContent = win ? "胜利" : "失败";
}

/* ==================== 绘制 ==================== */
function draw() {
  ctx.clearRect(0, 0, W, H);
  drawBg();
  drawGrid();
  drawPathTiles();
  drawRunes();
  drawBuildMarkers();
  drawTowers();
  drawEnemies();
  drawProjectiles();
  drawCore();
  drawEffects();
  drawLabels();
  drawWaterOverlay();
  if (state.ended && state.resultData) drawResultPanel(state.resultData);
}

function drawBg() {
  var g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#8de0d2"); g.addColorStop(0.5, "#5bc5c3"); g.addColorStop(1, "#2b9aaa");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.10;
  for (var x = -200; x < W + 200; x += 220) {
    var sw = Math.sin(state.elapsed * 0.2 + x) * 16;
    var l = ctx.createLinearGradient(x, 0, x + 140, H);
    l.addColorStop(0, "rgba(255,255,220,0.8)"); l.addColorStop(1, "rgba(255,255,220,0)");
    ctx.fillStyle = l; ctx.beginPath();
    ctx.moveTo(x + sw, 0); ctx.lineTo(x + 90 + sw, 0);
    ctx.lineTo(x + 270, H); ctx.lineTo(x + 100, H); ctx.fill();
  }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = "rgba(230,255,245,0.18)"; ctx.lineWidth = 2;
  for (var y = 50; y < H; y += 82) {
    ctx.beginPath();
    for (var x = -20; x <= W + 20; x += 30) { var wy = y + Math.sin(x * 0.022 + state.elapsed * 0.7) * 5; if (x === -20) ctx.moveTo(x, wy); else ctx.lineTo(x, wy); }
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrid() {
  for (var i = 0; i < tiles.length; i++) {
    var t = tiles[i]; if (t.type === "path" || t.type === "core") continue;
    var x = t.x - GRID.cellW / 2, y = t.y - GRID.cellH / 2, w = GRID.cellW, h = GRID.cellH;
    var fillS, strokeS;
    if (t.type === "high") { fillS = "rgba(245,232,200,0.75)"; strokeS = "rgba(180,145,90,0.65)"; }
    else if (t.type === "normal") { fillS = "rgba(228,215,180,0.65)"; strokeS = "rgba(150,125,85,0.5)"; }
    else { var wl = state.waterLevel; if (wl === "dry") { fillS = "rgba(220,210,175,0.65)"; strokeS = "rgba(140,115,75,0.55)"; } else if (wl === "normal") { fillS = "rgba(130,200,185,0.55)"; strokeS = "rgba(70,140,130,0.6)"; } else { fillS = "rgba(90,180,195,0.6)"; strokeS = "rgba(40,120,140,0.65)"; } }
    if (t === hoverTile && state.running && !state.ended) { strokeS = "rgba(255,244,178,0.95)"; ctx.lineWidth = 3; } else { ctx.lineWidth = t.type === "high" ? 2.5 : 1.5; }
    ctx.fillStyle = fillS; ctx.strokeStyle = strokeS;
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 6); ctx.fill(); ctx.stroke();
    if (t.type === "low" && state.waterLevel === "dry") { ctx.strokeStyle = "rgba(100,80,55,0.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(t.x - 12, t.y - 8); ctx.lineTo(t.x - 3, t.y + 4); ctx.lineTo(t.x + 8, t.y + 10); ctx.moveTo(t.x + 5, t.y - 10); ctx.lineTo(t.x + 10, t.y - 2); ctx.stroke(); }
    if (t.type === "low" && state.waterLevel === "normal") { ctx.strokeStyle = "rgba(255,255,240,0.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(t.x - 6, t.y - 2, 8, 0, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(t.x + 5, t.y + 3, 5, 0, Math.PI * 1.5); ctx.stroke(); }
    if (t.type === "low" && state.waterLevel === "flood") { ctx.strokeStyle = "rgba(220,255,250,0.55)"; ctx.lineWidth = 1.5; for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(t.x - 8 + j * 8, t.y - 4 + j * 3, 4 + j * 3, 0, Math.PI * 1.8); ctx.stroke(); } }
  }
}

function drawRunes() {
  for (var i = 0; i < tiles.length; i++) {
    var t = tiles[i]; if (!t.runeRevealed || !t.runeType) continue;
    var rt = RUNE_TYPES[t.runeType], active = isRuneActive(t);
    var pulse = 1 + Math.sin(state.elapsed * 3 + t.col * 0.5) * 0.06;
    ctx.save(); ctx.translate(t.x, t.y); ctx.scale(pulse, pulse);
    ctx.beginPath(); ctx.strokeStyle = active ? rt.color : "rgba(120,120,120,0.4)"; ctx.lineWidth = 3;
    ctx.shadowColor = active ? rt.color : "transparent"; ctx.shadowBlur = active ? 14 : 0;
    ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.font = "bold 24px KaiTi"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = active ? rt.color : "rgba(140,140,140,0.5)"; ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 2;
    ctx.strokeText(rt.char, 0, -1); ctx.fillText(rt.char, 0, -1);
    if (!active) { ctx.fillStyle = "rgba(80,180,210,0.4)"; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.font = "bold 9px Microsoft YaHei"; ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillText("淹没", 0, 16); }
    ctx.restore();
  }
}

function drawPathTiles() {
  var keys2 = Object.keys(PATH_CELLS);
  for (var k = 0; k < keys2.length; k++) {
    var key = keys2[k], cells = PATH_CELLS[key];
    // active: 正在战斗中 waveActive
    // previewing: 点击召来后的倒计时阶段
    // preparing: 准备阶段（下一波方向已预示）
    var active = state.activeEntrance === key && state.waveActive;
    var previewing = state.wavePreview && state.activeEntrance === key;
    var preparing = (!state.waveActive && !state.wavePreview && !state.ended && state.nextActiveEntrance === key);
    var isHighlighted = active || previewing || preparing;
    var previewPulse = previewing ? 0.5 + Math.sin(state.elapsed * 3.5) * 0.5 : 0;
    var preparePulse = preparing ? 0.3 + Math.sin(state.elapsed * 1.8) * 0.3 : 0;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i][0], r = cells[i][1]; if (c < 0 || c >= GRID.cols || r < 0 || r >= GRID.rows) continue;
      var p = cellCenter(c, r), x = p.x - GRID.cellW / 2, y = p.y - GRID.cellH / 2, w = GRID.cellW, h = GRID.cellH;
      // 预览/准备阶段发光外圈
      if (previewing && previewPulse > 0.3) {
        ctx.save(); ctx.globalAlpha = previewPulse * 0.5;
        ctx.shadowColor = "#ffd36a"; ctx.shadowBlur = 20 * previewPulse;
        ctx.fillStyle = "rgba(255,211,106,0.45)"; ctx.strokeStyle = "rgba(255,211,106,0.9)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 8); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (preparing && preparePulse > 0.2) {
        ctx.save(); ctx.globalAlpha = preparePulse * 0.4;
        ctx.shadowColor = "#ff8800"; ctx.shadowBlur = 14 * preparePulse;
        ctx.fillStyle = "rgba(255,160,60,0.3)"; ctx.strokeStyle = "rgba(255,140,40,0.75)"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // 路径地块
      if (previewing) {
        ctx.fillStyle = "rgba(255,230,140," + (0.7 + previewPulse * 0.25) + ")";
        ctx.strokeStyle = "rgba(200,150,40,0.9)"; ctx.lineWidth = 2.5;
      } else if (preparing) {
        ctx.fillStyle = "rgba(255,190,100," + (0.55 + preparePulse * 0.2) + ")";
        ctx.strokeStyle = "rgba(200,120,30,0.75)"; ctx.lineWidth = 2;
      } else if (active) {
        ctx.fillStyle = "rgba(80,200,210,0.7)";
        ctx.strokeStyle = "rgba(30,140,140,0.7)"; ctx.lineWidth = 2;
      } else {
        ctx.fillStyle = "rgba(190,165,115,0.55)";
        ctx.strokeStyle = "rgba(140,110,70,0.5)"; ctx.lineWidth = 2;
      }
      ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 6); ctx.fill(); ctx.stroke();
      // 路径方向箭头
      if (i < cells.length - 1) {
        var next = cellCenter(cells[i + 1][0], cells[i + 1][1]), angle = Math.atan2(next.y - p.y, next.x - p.x);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(angle);
        if (previewing) {
          ctx.fillStyle = "rgba(255,220,120," + (0.7 + previewPulse * 0.25) + ")";
        } else if (preparing) {
          ctx.fillStyle = "rgba(255,180,80," + (0.5 + preparePulse * 0.25) + ")";
        } else if (active) {
          ctx.fillStyle = "rgba(220,255,245,0.8)";
        } else {
          ctx.fillStyle = "rgba(240,220,185,0.6)";
        }
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
  }
}

function drawBuildMarkers() {
  for (var i = 0; i < BUILD_SITES.length; i++) {
    var site = BUILD_SITES[i]; if (site.built || site.runeRevealed) continue;
    var tp = TOWER_TYPES[state.selectedTower], can = canPlaceTower(site, tp);
    var pulse = 1 + Math.sin(state.elapsed * 2.2 + site.col * 0.5 + site.row * 0.3) * 0.05;
    ctx.save(); ctx.translate(site.x, site.y); ctx.scale(pulse, pulse);
    ctx.fillStyle = can.ok ? "rgba(120,180,140,0.6)" : "rgba(200,120,100,0.5)"; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,240,0.7)"; ctx.font = "bold 12px KaiTi"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(can.ok ? "+" : "×", 0, 0);
    ctx.restore();
  }
}

function drawTowers() {
  for (var i = 0; i < state.towers.length; i++) {
    var tw = state.towers[i], active = isTowerActive(tw), alpha = active ? 1 : 0.35;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(tw.x, tw.y);
    ctx.fillStyle = "rgba(30,80,70,0.15)"; ctx.beginPath(); ctx.ellipse(0, 13, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (tw.towerType.isWaterUnit) {
      ctx.fillStyle = active ? "#b2e0a0" : "#8a8a8a"; ctx.strokeStyle = active ? "#4a8a3a" : "#5a5a5a"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(tw.angle || -Math.PI / 2); ctx.fillStyle = active ? "#5fa944" : "#6a6a6a"; ctx.beginPath(); ctx.roundRect(8, -5, 18, 10, 5); ctx.fill(); ctx.stroke();
      if (active && state.waterLevel !== "dry") { ctx.strokeStyle = "rgba(99,230,242,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 22, -0.4, 0.8); ctx.stroke(); }
    } else {
      ctx.fillStyle = active ? "#fef9ed" : "#9a9a9a"; ctx.strokeStyle = active ? "#604c36" : "#5a5a5a"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -2, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = active ? "#f2c86b" : "#8a8a8a"; ctx.beginPath(); ctx.moveTo(-10, 3); ctx.lineTo(-22, -7); ctx.lineTo(-18, -1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(10, 3); ctx.lineTo(22, -7); ctx.lineTo(18, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.rotate(tw.angle || -Math.PI / 2); ctx.fillStyle = active ? "#f2aa43" : "#8a7a6a"; ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(23, 0); ctx.lineTo(12, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#354038"; ctx.beginPath(); ctx.arc(3, -7, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#f8f1dc"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(-19, -18); ctx.moveTo(-7, -12); ctx.lineTo(-10, -22); ctx.stroke();
    }
    ctx.restore();
    if (!active) { ctx.fillStyle = "rgba(200,60,40,0.7)"; ctx.font = "bold 11px Microsoft YaHei"; ctx.textAlign = "center"; ctx.fillText("失效", tw.x, tw.y - 24); }
    if (tw.site.runeRevealed && tw.site.runeType) { var rt = RUNE_TYPES[tw.site.runeType]; ctx.fillStyle = isRuneActive(tw.site) ? rt.color : "#999"; ctx.font = "bold 14px KaiTi"; ctx.textAlign = "center"; ctx.fillText(rt.char, tw.x, tw.y + 36); }
  }
}

function drawEnemies() { /* same logic */ for (var i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.dead) continue; var bob = Math.sin(e.pulse) * 2, r = e.radius; ctx.save(); ctx.translate(e.x, e.y + bob); ctx.fillStyle = "rgba(25,90,85,0.15)"; ctx.beginPath(); ctx.ellipse(0, r * 0.65, r * 0.8, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "rgba(85,201,237,0.7)"; ctx.strokeStyle = "#337d93"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); if (e.slowFactor < 1) { ctx.strokeStyle = "rgba(220,255,246,0.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke(); } ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.beginPath(); ctx.arc(-4, -5, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#2f4546"; ctx.beginPath(); ctx.arc(-5, 1, 2.3, 0, Math.PI * 2); ctx.arc(5, 1, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#2f6370"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, 4, 3.5, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.restore(); var bw = r * 2, by = e.y - r - 10 + bob; ctx.fillStyle = "#fff4d4"; ctx.strokeStyle = "#5d513e"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(e.x - bw / 2, by, bw, 5, 2.5); ctx.fill(); ctx.stroke(); var ratio = Math.max(0, e.hp / e.maxHp); ctx.fillStyle = ratio > 0.35 ? "#55c992" : "#e97865"; ctx.fillRect(e.x - bw / 2 + 1, by + 1, (bw - 2) * ratio, 3); } }
function drawProjectiles() { /* same logic */ for (var i = 0; i < state.projectiles.length; i++) { var p = state.projectiles[i]; if (p.dead) continue; for (var k = 0; k < p.trail.length; k++) { var pt = p.trail[k]; ctx.fillStyle = "rgba(255,244,199," + (pt.life * 4) + ")"; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2); ctx.fill(); } ctx.save(); ctx.translate(p.x, p.y); var a = p.target ? Math.atan2(p.target.y - p.y, p.target.x - p.x) : 0; ctx.rotate(a); if (p.isSeagrass) { ctx.fillStyle = "rgba(130,220,150,0.8)"; ctx.strokeStyle = "#3a8a4a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.beginPath(); ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2); ctx.fill(); } else { ctx.strokeStyle = "#fff8dc"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke(); ctx.fillStyle = "#f2b858"; ctx.strokeStyle = "#604c36"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(3, -3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "white"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-12, -3.5); ctx.moveTo(-8, 0); ctx.lineTo(-12, 3.5); ctx.stroke(); } ctx.restore(); } }

function drawCore() {
  var sr = state.seal / INITIAL_SEAL;
  var pulse = 1 + Math.sin(state.elapsed * 2.4) * 0.05;
  var coreR = 80; // 图片半径
  var hasImg = typeof assets !== "undefined" && assets.isReady("stone_fish_core");

  if (hasImg) {
    // ===== 使用精美素材绘制 =====
    ctx.save(); ctx.translate(CORE.x, CORE.y); ctx.scale(pulse, pulse);

    // 多层封印光环
    for (var i = 3; i >= 0; i--) {
      var gc = sr > 0.5 ? "99,230,242" : sr > 0.25 ? "255,211,106" : "233,120,101";
      var alpha = 0.06 + i * 0.07;
      ctx.strokeStyle = "rgba(" + gc + "," + alpha.toFixed(2) + ")";
      ctx.lineWidth = 2.5 + i * 0.5;
      ctx.beginPath(); ctx.arc(0, 0, coreR + i * 14, 0, Math.PI * 2); ctx.stroke();
    }

    // 石鱼核心图片
    ctx.shadowColor = sr > 0.5 ? "rgba(99,230,242,0.5)" : sr > 0.25 ? "rgba(255,211,106,0.5)" : "rgba(233,120,101,0.5)";
    ctx.shadowBlur = 16;
    assets.draw(ctx, "stone_fish_core", 0, 0, coreR * 2, coreR * 2, { anchorX: 0.5, anchorY: 0.5 });
    ctx.shadowBlur = 0;

    ctx.restore();
  } else {
    // ===== 回退：几何占位 =====
    ctx.save(); ctx.translate(CORE.x, CORE.y); ctx.scale(pulse, pulse);
    for (var i = 3; i > 0; i--) {
      var gc = sr > 0.5 ? "99,230,242" : sr > 0.25 ? "255,211,106" : "233,120,101";
      ctx.strokeStyle = "rgba(" + gc + "," + (0.08 + i * 0.07).toFixed(2) + ")";
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 33 + i * 15, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.rotate(state.elapsed * 0.12);
    ctx.strokeStyle = "rgba(255,244,178,0.7)"; ctx.lineWidth = 2.5;
    ctx.strokeRect(-38, -38, 76, 76); ctx.rotate(Math.PI / 4); ctx.strokeRect(-26, -26, 52, 52);
    ctx.rotate(-Math.PI / 4 - state.elapsed * 0.12);
    ctx.fillStyle = "#849d79"; ctx.strokeStyle = "#4d665a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-2, 0, 34, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-52, -20); ctx.lineTo(-45, 0); ctx.lineTo(-52, 20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    var ec = sr > 0.5 ? "#63e6f2" : sr > 0.25 ? "#ffd36a" : "#e97865";
    ctx.fillStyle = ec; ctx.shadowColor = ec; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(13, -5, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(64,80,58,0.6)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-5, 0, 8, -1.3, 1.3); ctx.stroke();
    ctx.font = "bold 12px KaiTi"; ctx.fillStyle = "rgba(57,77,54,0.7)";
    ctx.textAlign = "center"; ctx.fillText("丰", -9, 5);
    ctx.restore();
  }

  // 封印健康环（始终绘制）
  var ringR = coreR + 20;
  var hpColor = sr > 0.5 ? "#54c9b5" : sr > 0.25 ? "#dfbd69" : "#d8705f";
  ctx.strokeStyle = hpColor; ctx.lineWidth = 3.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(CORE.x, CORE.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sr); ctx.stroke();
  // 封印环底色
  ctx.strokeStyle = "rgba(60,60,50,0.18)"; ctx.lineWidth = 2; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.arc(CORE.x, CORE.y, ringR, 0, Math.PI * 2); ctx.stroke();

  // 石鱼石标签
  ctx.fillStyle = "#fff1c1"; ctx.strokeStyle = "#674b32"; ctx.lineWidth = 2.5;
  ctx.font = "bold 15px KaiTi"; ctx.textAlign = "center";
  ctx.strokeText("石鱼石", CORE.x, CORE.y + ringR + 18); ctx.fillText("石鱼石", CORE.x, CORE.y + ringR + 18);
}

function drawWaterOverlay() {
  if (state.waterLevel === "flood") { ctx.save(); ctx.globalAlpha = 0.15; ctx.fillStyle = "rgba(80,180,210,0.4)"; ctx.fillRect(0, H * 0.55, W, H * 0.45); ctx.restore(); }
  if (state.waterLevel === "dry") { ctx.save(); ctx.globalAlpha = 0.10; ctx.fillStyle = "rgba(210,180,140,0.4)"; ctx.fillRect(0, H * 0.55, W, H * 0.45); ctx.restore(); }
}
function drawLabels() {
  var labels = [{ t: "北 · 寒潮口", x: CORE.x, y: 8, k: "north" },{ t: "南 · 洪峰口", x: CORE.x, y: H - 4, k: "south" },{ t: "西 · 泥沙口", x: 90, y: CORE.y, k: "west" },{ t: "东 · 江雾口", x: W - 90, y: CORE.y, k: "east" }];
  for (var i = 0; i < labels.length; i++) {
    var l = labels[i];
    var active = state.waveActive && state.activeEntrance === l.k;
    var previewing = state.wavePreview && state.activeEntrance === l.k;
    var preparing = !state.waveActive && !state.wavePreview && !state.ended && state.nextActiveEntrance === l.k;
    var isHighlighted = active || previewing || preparing;
    var pulse = (previewing || preparing) ? 1 + Math.sin(state.elapsed * 4) * (previewing ? 0.3 : 0.2) : 1;
    ctx.save(); ctx.translate(l.x, l.y); ctx.scale(pulse, pulse);
    ctx.font = "bold " + (isHighlighted ? 15 : 12) + "px KaiTi"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (previewing) {
      ctx.shadowColor = "#ffd36a"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#fff8cc"; ctx.strokeStyle = "rgba(233,120,101,0.7)"; ctx.lineWidth = 3;
    } else if (preparing) {
      ctx.shadowColor = "#ff8800"; ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffe8aa"; ctx.strokeStyle = "rgba(180,100,30,0.6)"; ctx.lineWidth = 3;
    } else if (active) {
      ctx.fillStyle = "#e6ffe8";
      ctx.strokeStyle = "rgba(40,80,55,0.45)"; ctx.lineWidth = 2;
    } else {
      ctx.fillStyle = "rgba(200,220,210,0.55)";
      ctx.strokeStyle = "rgba(40,80,55,0.45)"; ctx.lineWidth = 2;
    }
    ctx.strokeText(l.t, 0, 0); ctx.fillText(l.t, 0, 0);
    ctx.shadowBlur = 0; ctx.restore();
  }
}
function drawEffects() { for (var i = 0; i < effects.length; i++) { var ef = effects[i], a = ef.life / 0.35; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ef.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (1 - a * 0.5), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } }

/* ---- 结算面板绘制（Canvas） ---- */
function drawResultPanel(data) {
  // 深色遮罩
  ctx.fillStyle = "rgba(15,60,55,0.75)"; ctx.fillRect(0, 0, W, H);

  var pw = data.victory ? 620 : 520, ph = data.victory ? 450 : 370;
  var px = (W - pw) / 2, py = (H - ph) / 2 - 10;

  // 面板背景
  ctx.fillStyle = "rgba(255,243,214,0.97)"; ctx.strokeStyle = "#a87343"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 20); ctx.fill(); ctx.stroke();

  // 标题
  ctx.fillStyle = data.victory ? "#2fa79f" : "#b84f46";
  ctx.font = "bold 30px KaiTi"; ctx.textAlign = "center";
  ctx.fillText(data.title, W / 2, py + 55);

  // 副标题
  ctx.fillStyle = "#7b725f"; ctx.font = "bold 14px Microsoft YaHei";
  ctx.fillText(data.subtitle, W / 2, py + 80);

  if (data.victory) {
    // 评级
    var ratingColors = { "平年": "#b8a080", "小丰年": "#b3893f", "丰年": "#2fa79f", "大丰年": "#4fa4ce", "瑞年": "#f0b84d" };
    var rc = ratingColors[data.ratingName] || "#2fa79f";
    ctx.fillStyle = rc; ctx.font = "bold 48px KaiTi"; ctx.fillText(data.ratingName, W / 2, py + 150);
    ctx.fillStyle = "#3f3a2e"; ctx.font = "bold 13px Microsoft YaHei"; ctx.fillText("评分：" + data.score + " / 100", W / 2, py + 175);

    // 分栏统计
    var leftX = px + 40, rightX = px + pw / 2 + 20, rowY = py + 210;
    var itemsL = ["封印值剩余：" + data.finalSeal, "击败水祟：" + data.killed, "漏过水祟：" + data.leaked, "建造灵塔：" + data.built];
    var itemsR = ["显露铭文：" + data.revealed, "利用铭文：" + data.usedRunes, "经历水位：" + data.waterHistory, "剩余灵砂：" + data.remainingGold];
    ctx.font = "bold 13px Microsoft YaHei"; ctx.textAlign = "left";
    for (var i = 0; i < 4; i++) { ctx.fillStyle = "#3f3a2e"; ctx.fillText(itemsL[i], leftX, rowY + i * 30); ctx.fillText(itemsR[i], rightX, rowY + i * 30); }

    // 评级文案
    ctx.textAlign = "center"; ctx.fillStyle = "#5e6554"; ctx.font = "bold 12px Microsoft YaHei";
    ctx.fillText(data.ratingDesc, W / 2, py + 375);
  } else {
    // 失败面板
    var fy = py + 110;
    ctx.font = "bold 14px Microsoft YaHei"; ctx.textAlign = "center";
    ctx.fillStyle = "#3f3a2e";
    ctx.fillText("坚持波次：" + data.wavesHeld + " / " + TOTAL_WAVES, W / 2, fy);
    ctx.fillText("击败水祟：" + data.killed + "    漏过水祟：" + data.leaked, W / 2, fy + 28);
    ctx.fillText("建造灵塔：" + data.built + "    显露铭文：" + data.revealed, W / 2, fy + 56);
    ctx.fillText("经历水位：" + data.waterHistory, W / 2, fy + 84);
    ctx.fillStyle = "#b84f46"; ctx.font = "bold 13px KaiTi";
    ctx.fillText(data.failComment, W / 2, fy + 140);
  }

  // 重新开始按钮
  var btnW = 160, btnH = 42, btnX = W / 2 - btnW / 2, btnY = py + ph - 68;
  ctx.fillStyle = "#2c9f98"; ctx.strokeStyle = "#6e472d"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(btnX, btnY, btnW, btnH, 21); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff7da"; ctx.font = "bold 15px Microsoft YaHei"; ctx.textAlign = "center";
  ctx.fillText("重新开始", W / 2, btnY + btnH / 2 + 5);

  // 存储按钮区域用于点击检测
  state._resultBtn = { x: btnX, y: btnY, w: btnW, h: btnH };
}

/* ==================== UI ==================== */
function updateUI() { ui.gold.textContent = state.gold; ui.seal.textContent = state.seal; ui.wave.textContent = Math.max(0, state.waveIndex + 1); ui.totalWaves.textContent = TOTAL_WAVES; ui.waterText.textContent = WATER_DISPLAY[state.waterLevel]; }
function toast(msg) { ui.toast.textContent = msg; ui.toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(function() { ui.toast.classList.remove("show"); }, 1800); }
function setMsg(msg, dur) { ui.message.textContent = msg; if (dur) { clearTimeout(msgTimer); msgTimer = setTimeout(function() { ui.message.textContent = ""; }, dur); } }
function selectTower(key) { state.selectedTower = key; ui.craneBtn.classList.toggle("selected", key === "crane"); ui.seaBtn.classList.toggle("selected", key === "seagrass"); var tp = TOWER_TYPES[key]; setMsg("当前选择：" + tp.name + "（" + (tp.isWaterUnit ? "水系" : "非水系") + "，贝 " + tp.cost + "）"); }

/* ---- 铭文浮层 ---- */
function findTileAt(cx, cy) { for (var i = 0; i < tiles.length; i++) { var t = tiles[i]; if (Math.hypot(cx - t.x, cy - t.y) < GRID.cellW / 2) return t; } return null; }
function showRuneTooltip(tile, ev) {
  if (!tile || !tile.runeRevealed || !tile.runeType) { hideRuneTooltip(); return; }
  var rt = RUNE_TYPES[tile.runeType], active = isRuneActive(tile);
  ui.runeTooltipChar.textContent = rt.char; ui.runeTooltipName.textContent = rt.name;
  ui.runeTooltipEffect.textContent = rt.effect; ui.runeTooltipStatus.textContent = active ? "" : "已被涨水淹没，暂时失效";
  ui.runeTooltipChar.style.color = active ? rt.color : "#999"; ui.runeTooltip.classList.remove("hidden");
  var rect = canvas.getBoundingClientRect(); ui.runeTooltip.style.left = (ev.clientX - rect.left + 18) + "px"; ui.runeTooltip.style.top = (ev.clientY - rect.top - 10) + "px";
}
function hideRuneTooltip() { ui.runeTooltip.classList.add("hidden"); }

/* ==================== 事件 ==================== */
function startGame() {
  resetGame();
  state.running = true;
  state.nextActiveEntrance = ENTRANCE_KEYS[Math.floor(Math.random() * ENTRANCE_KEYS.length)];
  ui.startOverlay.classList.remove("visible");
  ui.waveBtn.disabled = false;
  ui.waveHint.textContent = "第 1 浪已就绪";
  ui.status.textContent = "封印阵已开启";
  ui.waterText.textContent = WATER_DISPLAY[state.waterLevel];
  var entranceNames = { north: "北·寒潮口", south: "南·洪峰口", west: "西·泥沙口", east: "东·江雾口" };
  setMsg("封印阵已开启 · " + entranceNames[state.nextActiveEntrance] + " 预测来犯 · 请提前布防");
  updateUI();
}
ui.startBtn.addEventListener("click", startGame);
ui.waveBtn.addEventListener("click", nextWave);
ui.craneBtn.addEventListener("click", function() { selectTower("crane"); });
ui.seaBtn.addEventListener("click", function() { selectTower("seagrass"); });

canvas.addEventListener("mousemove", function(ev) {
  var rect = canvas.getBoundingClientRect(), sx = W / rect.width, sy = H / rect.height;
  var cx = (ev.clientX - rect.left) * sx, cy = (ev.clientY - rect.top) * sy;
  hoverTile = findTileAt(cx, cy);
  if (hoverTile && hoverTile.runeRevealed && hoverTile.runeType) showRuneTooltip(hoverTile, ev); else hideRuneTooltip();
});
canvas.addEventListener("mouseleave", function() { hoverTile = null; hideRuneTooltip(); });

canvas.addEventListener("click", function(ev) {
  var rect = canvas.getBoundingClientRect(), sx = W / rect.width, sy = H / rect.height;
  var cx = (ev.clientX - rect.left) * sx, cy = (ev.clientY - rect.top) * sy;

  // 结算面板点击重新开始
  if (state.ended && state._resultBtn) {
    var b = state._resultBtn;
    if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) { startGame(); return; }
    return;
  }

  if (!state.running || state.ended) return;
  var clickedTile = findTileAt(cx, cy);
  if (clickedTile && clickedTile.runeRevealed && clickedTile.runeType) {
    var rt = RUNE_TYPES[clickedTile.runeType], active = isRuneActive(clickedTile);
    toast("『" + rt.char + "』：" + (active ? rt.effect : "已被涨水淹没，暂时失效"));
    setMsg(rt.name + "：" + (active ? rt.effect : "已被涨水淹没，暂时失效"), 2000);
    return;
  }
  var best = null, bestD = 42;
  for (var i = 0; i < BUILD_SITES.length; i++) { var s = BUILD_SITES[i]; if (s.built) continue; var d = Math.hypot(cx - s.x, cy - s.y); if (d < bestD) { bestD = d; best = s; } }
  if (!best) return;
  var tp = TOWER_TYPES[state.selectedTower], can = canPlaceTower(best, tp);
  if (!can.ok) { toast(can.reason); setMsg(can.reason, 1500); return; }
  if (state.gold < tp.cost) { toast("灵砂不足，需要 " + tp.cost + "，当前 " + state.gold); setMsg("灵砂不足", 1500); return; }
  var tw = { x: best.x, y: best.y, site: best, towerType: tp, cd: 0, angle: -Math.PI / 2 };
  best.built = true; best.tower = tw; state.towers.push(tw); state.gold -= tp.cost;
  state.stats.towersBuilt++;
  effect(best.x, best.y, tp.color, 26); toast(tp.name + "已落阵");
  if (best.runeRevealed && best.runeType) { var rti = RUNE_TYPES[best.runeType]; setMsg(tp.name + "部署于『" + rti.char + "』：" + rti.effect, 2000); }
  else setMsg(tp.name + "已部署在" + (best.type === "low" ? "低" : best.type === "high" ? "高" : "普通") + "地块", 1500);
  updateUI();
});

document.addEventListener("keydown", function(ev) {
  if (ev.key === "1") selectTower("crane");
  if (ev.key === "2") selectTower("seagrass");
  if (ev.key.toLowerCase() === "n" && !ev.repeat) nextWave();
});

/* ==================== 启动 ==================== */
resetGame();
lastTime = performance.now();
requestAnimationFrame(gameLoop);