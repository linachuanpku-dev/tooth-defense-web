/* 牙齿保卫战 —— 儿童向类幸存者 H5 小游戏（马拉松赛制：一局 15 分钟，10 个 boss） */
(function () {
  "use strict";

  // ---------- 画布 ----------
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------- 素材：优先加载 assets/ 下的 PNG，缺图自动退回表情符号 ----------
  const SPRITES = {
    tooth:   { emoji: "🦷" },
    brush:   { emoji: "🪥" },
    rinse:   { emoji: "🫧" },
    floss:   { emoji: "🧵" },
    jet:     { emoji: "💧" },
    gum:     { emoji: "🍃" },
    light:   { emoji: "🔦" },
    book:    { emoji: "📖" },
    clock:   { emoji: "⏱️" },
    magnet:  { emoji: "🧲" },
    shoes:   { emoji: "👟" },
    apple:   { emoji: "🍎" },
    shield:  { emoji: "🛡️" },
    milk:    { emoji: "🥛" },
    gem:     { emoji: "✨" },
    coin:    { emoji: "🪙" },
    chest:   { emoji: "🎁" },
    dentist: { emoji: "🧑‍⚕️" },
    crown:   { emoji: "👑" },
    germ:    { emoji: "🦠" },
    candy:   { emoji: "🍬" },
    cookie:  { emoji: "🍪" },
    cola:    { emoji: "🧋" },
    choco:   { emoji: "🍫" },
    lolli:   { emoji: "🍭" },
    cupcake: { emoji: "🧁" },
    icecream:{ emoji: "🍦" },
    donut:   { emoji: "🍩" },
    slime:   { emoji: "🫠" },
    boss1:   { emoji: "🦠" },
    boss2:   { emoji: "🍬" },
    boss3:   { emoji: "🧋" },
    boss4:   { emoji: "🍭" },
    boss5:   { emoji: "🫠" },
    boss6:   { emoji: "🍫" },
    boss7:   { emoji: "🍦" },
    boss8:   { emoji: "🪨" },
    boss9:   { emoji: "👻" },
    boss10:  { emoji: "😈" },
  };
  for (const key of Object.keys(SPRITES)) {
    const img = new Image();
    img.onload = () => { SPRITES[key].img = img; };
    img.src = "assets/" + key + ".png";
  }

  function drawSprite(key, x, y, size, rot) {
    const s = SPRITES[key];
    if (!s) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (s.img) {
      ctx.drawImage(s.img, -size / 2, -size / 2, size, size);
    } else {
      ctx.font = size + "px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.emoji, 0, size * 0.06);
    }
    ctx.restore();
  }

  // ---------- 音效 ----------
  let audioCtx = null, muted = false;
  function initAudio() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  function tone(freq, dur, type, vol, delay) {
    if (muted || !audioCtx) return;
    const t = audioCtx.currentTime + (delay || 0);
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type || "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur);
  }
  const sfx = {
    hit:     () => tone(220, 0.07, "square", 0.04),
    collect: () => tone(880, 0.08, "sine", 0.06),
    hurt:    () => tone(140, 0.25, "sawtooth", 0.09),
    levelup: () => { tone(523, 0.12, "sine", 0.09); tone(659, 0.12, "sine", 0.09, 0.1); tone(784, 0.2, "sine", 0.09, 0.2); },
    pick:    () => tone(660, 0.1, "sine", 0.08),
    chest:   () => { tone(587, 0.12, "sine", 0.09); tone(880, 0.18, "sine", 0.09, 0.12); },
    evolve:  () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "sine", 0.1, i * 0.12)); },
    victory: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, "sine", 0.1, i * 0.18)); },
    defeat:  () => { [392, 330, 262].forEach((f, i) => tone(f, 0.3, "triangle", 0.09, i * 0.22)); },
    boss:    () => { tone(110, 0.5, "sawtooth", 0.1); tone(147, 0.5, "sawtooth", 0.1, 0.4); },
    dentist: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15, "square", 0.08, i * 0.09)); },
  };

  // ---------- 常量 ----------
  const RUN_LEN = 900;            // 15 分钟
  const BOSS_GAP = 90;            // 每 90 秒一个 boss
  const PLAYER_SPEED = 175;
  const INVULN_TIME = 1.3;
  const BASE_MAGNET = 80;
  const ENEMY_CAP = 130;

  const TIPS = [
    "每天早晚刷牙，每次至少 2 分钟哦！",
    "睡前刷完牙，就不要再吃东西啦。",
    "少喝甜饮料，喝完记得用清水漱漱口。",
    "牙线可以清理牙刷够不到的牙缝。",
    "含氟牙膏能给牙齿穿上小盔甲。",
    "每半年请牙医检查一次牙齿。",
    "吃完糖漱漱口，蛀牙菌就没饭吃啦。",
    "牙齿不舒服要早点告诉爸爸妈妈和牙医。",
    "电动牙刷也要刷够 2 分钟才干净。",
    "窝沟封闭能帮大牙挡住蛀牙菌。",
  ];

  // ---------- 杂兵表（unlock：第几秒开始出现；cls：germ=细菌类 / sweet=甜食类） ----------
  const ENEMY_TYPES = {
    germ:    { sprite: "germ",    size: 36, hp: 1,   speed: 42, xp: 1, unlock: 0,   cls: "germ" },
    candy:   { sprite: "candy",   size: 34, hp: 1,   speed: 72, xp: 1, unlock: 40,  cls: "sweet" },
    cookie:  { sprite: "cookie",  size: 40, hp: 3,   speed: 48, xp: 2, unlock: 120, cls: "sweet" },
    // shoot：远程怪，走到 standoff 距离就停下朝玩家开火
    cola:    { sprite: "cola",    size: 38, hp: 2.5, speed: 55, xp: 2, unlock: 200, cls: "sweet",
               shoot: { cd: 4, speed: 140, standoff: 230, color: "#8a5a2b" } },
    choco:   { sprite: "choco",   size: 34, hp: 2,   speed: 85, xp: 2, unlock: 300, cls: "sweet" },
    lolli:   { sprite: "lolli",   size: 42, hp: 6,   speed: 32, xp: 3, unlock: 380, cls: "sweet" },
    cupcake: { sprite: "cupcake", size: 46, hp: 9,   speed: 30, xp: 4, unlock: 500, cls: "sweet" },
    icecream:{ sprite: "icecream",size: 38, hp: 5,   speed: 60, xp: 3, unlock: 620, cls: "sweet",
               shoot: { cd: 3.5, speed: 155, standoff: 260, color: "#9fdcf5" } },
    donut:   { sprite: "donut",   size: 40, hp: 7,   speed: 50, xp: 4, unlock: 740, cls: "sweet" },
    slime:   { sprite: "slime",   size: 52, hp: 8,   speed: 40, xp: 3, unlock: 99999, cls: "germ" }, // 只由史莱姆 boss 分裂产生
  };

  // ---------- Boss 表 ----------
  const BOSSES = [
    { sprite: "boss1",  name: "蛀牙菌大王",   hp: 130,  size: 105, speed: 32, kind: "summon",   cls: "germ" },
    { sprite: "boss2",  name: "糖果魔王",     hp: 190,  size: 100, speed: 36, kind: "shoot",    cls: "sweet" },
    { sprite: "boss3",  name: "可乐喷泉怪",   hp: 260,  size: 105, speed: 34, kind: "puddle",   cls: "sweet" },
    { sprite: "boss4",  name: "棒棒糖巨人",   hp: 330,  size: 120, speed: 30, kind: "dash",     cls: "sweet" },
    { sprite: "boss5",  name: "牙菌斑史莱姆", hp: 380,  size: 115, speed: 36, kind: "split",    cls: "germ" },
    { sprite: "boss6",  name: "巧克力恶龙",   hp: 460,  size: 110, speed: 48, kind: "shoot2",   cls: "sweet" },
    { sprite: "boss7",  name: "冰淇淋雪怪",   hp: 540,  size: 115, speed: 30, kind: "freeze",   cls: "sweet" },
    { sprite: "boss8",  name: "牙结石岩怪",   hp: 620,  size: 120, speed: 26, kind: "armor",    cls: "germ" },
    { sprite: "boss9",  name: "酸蚀幽灵",     hp: 700,  size: 110, speed: 34, kind: "teleport", cls: "germ" },
    { sprite: "boss10", name: "蛀牙魔王",     hp: 1000, size: 135, speed: 36, kind: "final",    cls: "germ" },
  ];

  // ---------- 遗物（诊所商店出售，就医主题，本局永久生效） ----------
  const RELICS = {
    fluor:   { icon: "🧴", name: "涂氟",     price: 45, desc: "15% 几率完全躲开伤害" },
    scaling: { icon: "💎", name: "洗牙",     price: 40, desc: "对细菌类敌人的伤害 +50%" },
    sealant: { icon: "🔰", name: "窝沟封闭", price: 50, desc: "每 30 秒自动获得一层护盾" },
    filling: { icon: "🩹", name: "补牙",     price: 35, desc: "每消灭 100 只敌人恢复 1 颗心" },
    checkup: { icon: "🩺", name: "定期检查", price: 30, desc: "生命上限 +2 并回满生命" },
    anesth:  { icon: "💉", name: "局部麻醉", price: 25, desc: "受伤后的无敌时间大幅延长" },
  };

  // ---------- 武器 / 宝物定义 ----------
  const WEAPONS = {
    brush: {
      icon: "🪥", name: "超级牙刷", max: 5, evoName: "电动金牙刷",
      descNew: "环绕自动攻击（初始武器）",
      descs: ["牙刷更大、转得更快", "牙刷再变大", "多一把牙刷！", "转速大提升", "第三把牙刷！"],
      evoDesc: "四把金牙刷高速旋转",
    },
    rinse: {
      icon: "🫧", name: "漱口水冲击波", max: 5, evoName: "漱口水大海啸",
      descNew: "定时冲出水波，冲走周围细菌",
      descs: ["水波更大", "冲得更勤", "水波再变大", "冲刷不停", "水波威力最大化"],
      evoDesc: "连绵不断的双重巨浪",
    },
    floss: {
      icon: "🧵", name: "牙线飞镖", max: 5, evoName: "牙线弹幕网",
      descNew: "自动射向最近的细菌",
      descs: ["发射更快", "可以穿透敌人", "发射再加速", "双重穿透", "极速连发"],
      evoDesc: "向八方齐射牙线弹幕",
    },
    jet: {
      icon: "💧", name: "冲牙器水枪", max: 5, evoName: "高压水炮",
      descNew: "朝走位方向喷出穿透水柱",
      descs: ["水柱更粗", "喷得更勤", "威力提升", "再次加速", "水柱最大化"],
      evoDesc: "巨型水炮横扫一切",
    },
    gum: {
      icon: "🍃", name: "木糖醇泡泡", max: 5, evoName: "泡泡结界",
      descNew: "身后留下粘泡泡，减速敌人",
      descs: ["泡泡更大", "泡泡更持久", "泡泡开始伤害敌人", "泡泡再变大", "泡泡威力最大化"],
      evoDesc: "环绕自身的减速伤害结界",
    },
    light: {
      icon: "🔦", name: "蓝光灯", max: 5, evoName: "双头激光灯",
      descNew: "一束旋转光柱持续扫射",
      descs: ["光柱更长", "转得更快", "伤害提升", "光柱再变长", "光柱威力最大化"],
      evoDesc: "两束超长激光高速扫射",
    },
  };
  const PASSIVES = {
    book:   { icon: "📖", name: "刷牙手册",  max: 5, desc: "所有武器伤害 +15%" },
    clock:  { icon: "⏱️", name: "小闹钟",    max: 5, desc: "武器冷却 -7%" },
    magnet: { icon: "🧲", name: "磁力吸管",  max: 5, desc: "吸星星范围变大" },
    shoes:  { icon: "👟", name: "小跑鞋",    max: 5, desc: "移动速度 +8%" },
    apple:  { icon: "🍎", name: "苹果能量",  max: 5, desc: "生命上限 +1 并恢复 1 颗心" },
    shield: { icon: "🛡️", name: "含氟护盾",  max: 3, desc: "挡一次伤害，过段时间恢复" },
  };
  // 进化搭档：武器满级 + 拥有对应宝物 → 开宝箱时进化
  const PAIR = { brush: "book", rinse: "clock", floss: "magnet", jet: "shoes", gum: "apple", light: "shield" };

  // ---------- 游戏状态 ----------
  let state = "menu"; // menu / playing / levelup / paused / end
  let game = null;

  function newGame(mode) {
    return {
      mode: mode || "normal",
      tut: { step: 0, moveT: 0, baseKills: 0, hint: "" },
      t: 0,
      player: {
        x: W / 2, y: H / 2, r: 22, hp: 6, maxHp: 6,
        invuln: 0, shieldCharges: 0, shieldTimer: 0,
        facing: { x: 1, y: 0 },
      },
      weapons: { brush: { lv: 1, evolved: false } },
      passives: {},
      relics: {}, coins: 0, sealantT: 30, fillKills: 0,
      cds: {}, brushAngle: 0, lightAngle: 0, lastBubble: null,
      enemies: [], bosses: [], gems: [], coinDrops: [], drops: [],
      shots: [], rings: [], eshots: [], puddles: [], bubbles: [],
      parts: [], floats: [],
      spawnCd: 1, eliteCd: 60,
      bossIndex: 0, shopDelay: 0,
      kills: 0, level: 1, xp: 0, xpNeed: 5,
      banner: null, shake: 0,
      result: null,
      reviveUsed: false, shopQuizDone: false,
    };
  }

  // ---------- 数值计算 ----------
  function dmgMult(g) { return 1 + 0.15 * (g.passives.book || 0); }
  function cdMult(g) { return 1 - 0.07 * (g.passives.clock || 0); }
  function magnetR(g) { return BASE_MAGNET + 35 * (g.passives.magnet || 0); }
  function moveSpeed(g) { return PLAYER_SPEED * (1 + 0.08 * (g.passives.shoes || 0)); }
  function hpScale(g) { return 1 + g.t / 300; }

  function brushStats(g) {
    const w = g.weapons.brush;
    if (!w) return null;
    if (w.evolved) return { count: 4, size: 74, orbit: 82, spin: 6, dmg: 2 * dmgMult(g) };
    const lv = w.lv;
    return {
      count: lv >= 5 ? 3 : lv >= 3 ? 2 : 1,
      size: 40 + lv * 7, orbit: 55 + lv * 5,
      spin: 2.6 + lv * 0.5, dmg: 1 * dmgMult(g),
    };
  }
  function rinseStats(g) {
    const w = g.weapons.rinse;
    if (!w) return null;
    if (w.evolved) return { cd: 2.4 * cdMult(g), maxR: 280, dmg: 2 * dmgMult(g), double: true };
    return { cd: (6.5 - w.lv * 0.65) * cdMult(g), maxR: 110 + w.lv * 30, dmg: 1 * dmgMult(g), double: false };
  }
  function flossStats(g) {
    const w = g.weapons.floss;
    if (!w) return null;
    if (w.evolved) return { cd: 1.3 * cdMult(g), pierce: 3, dmg: 1.5 * dmgMult(g), volley: true };
    return {
      cd: (1.9 - w.lv * 0.22) * cdMult(g),
      pierce: w.lv >= 5 ? 3 : w.lv >= 3 ? 2 : 1,
      dmg: 1 * dmgMult(g), volley: false,
    };
  }
  function jetStats(g) {
    const w = g.weapons.jet;
    if (!w) return null;
    if (w.evolved) return { cd: 1.1 * cdMult(g), dmg: 3.5 * dmgMult(g), r: 22, speed: 620 };
    return { cd: (2.6 - w.lv * 0.28) * cdMult(g), dmg: (2 + w.lv * 0.3) * dmgMult(g), r: 12 + w.lv * 2, speed: 520 };
  }
  function gumStats(g) {
    const w = g.weapons.gum;
    if (!w) return null;
    if (w.evolved) return { cd: 1.4 * cdMult(g), r: 52, life: 7, dps: 2 * dmgMult(g), aura: 115, auraDps: 2 * dmgMult(g) };
    return {
      cd: 1.6 * cdMult(g), r: 34 + w.lv * 5, life: 4.5 + w.lv * 0.6,
      dps: w.lv >= 3 ? 0.8 * dmgMult(g) : 0, aura: 0, auraDps: 0,
    };
  }
  function lightStats(g) {
    const w = g.weapons.light;
    if (!w) return null;
    if (w.evolved) return { beams: 2, len: 260, spin: 2.4, dps: 8 * dmgMult(g), width: 30 };
    return { beams: 1, len: 130 + w.lv * 16, spin: 1.1 + w.lv * 0.16, dps: (3 + w.lv * 0.7) * dmgMult(g), width: 26 };
  }
  function shieldMaxCharges(g) { return (g.passives.shield || 0) >= 3 ? 2 : 1; }
  function shieldRecharge(g) { return 14 - (g.passives.shield || 0) * 3; }
  function invulnTime(g) { return INVULN_TIME * (g.relics.anesth ? 1.7 : 1); }

  // ---------- 输入 ----------
  const input = { active: false, sx: 0, sy: 0, cx: 0, cy: 0, keys: {} };
  function pointerDown(x, y) {
    initAudio();
    input.active = true;
    input.sx = input.cx = x;
    input.sy = input.cy = y;
  }
  function pointerMove(x, y) { if (input.active) { input.cx = x; input.cy = y; } }
  function pointerUp() { input.active = false; }

  canvas.addEventListener("touchstart", (e) => { e.preventDefault(); const t = e.touches[0]; pointerDown(t.clientX, t.clientY); }, { passive: false });
  canvas.addEventListener("touchmove", (e) => { e.preventDefault(); const t = e.touches[0]; pointerMove(t.clientX, t.clientY); }, { passive: false });
  canvas.addEventListener("touchend", (e) => { e.preventDefault(); pointerUp(); }, { passive: false });
  canvas.addEventListener("mousedown", (e) => pointerDown(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => pointerMove(e.clientX, e.clientY));
  window.addEventListener("mouseup", pointerUp);
  window.addEventListener("keydown", (e) => { input.keys[e.key] = true; });
  window.addEventListener("keyup", (e) => { input.keys[e.key] = false; });

  function moveVector() {
    let dx = 0, dy = 0;
    const k = input.keys;
    if (k.ArrowLeft || k.a) dx -= 1;
    if (k.ArrowRight || k.d) dx += 1;
    if (k.ArrowUp || k.w) dy -= 1;
    if (k.ArrowDown || k.s) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      return { x: dx / len, y: dy / len, mag: 1 };
    }
    if (input.active) {
      const jx = input.cx - input.sx, jy = input.cy - input.sy;
      const len = Math.hypot(jx, jy);
      if (len < 6) return { x: 0, y: 0, mag: 0 };
      return { x: jx / len, y: jy / len, mag: Math.min(len / 50, 1) };
    }
    return { x: 0, y: 0, mag: 0 };
  }

  // ---------- 刷怪 ----------
  function spawnPos() {
    const side = Math.floor(Math.random() * 4);
    const m = 48;
    if (side === 0) return { x: Math.random() * W, y: -m };
    if (side === 1) return { x: Math.random() * W, y: H + m };
    if (side === 2) return { x: -m, y: Math.random() * H };
    return { x: W + m, y: Math.random() * H };
  }

  function currentPool(g) {
    return Object.keys(ENEMY_TYPES).filter((k) => ENEMY_TYPES[k].unlock <= g.t);
  }

  function spawnEnemy(g, typeKey, pos, elite) {
    if (g.enemies.length >= ENEMY_CAP) return;
    const type = ENEMY_TYPES[typeKey];
    const p = pos || spawnPos();
    const scale = hpScale(g);
    // 同类敌人体型随机（0.85~1.25 倍），块头越大血越厚
    const sizeJit = 0.85 + Math.random() * 0.4;
    const size = type.size * (elite ? 1.7 : 1) * sizeJit;
    g.enemies.push({
      x: p.x, y: p.y, type, typeKey,
      hp: type.hp * scale * (elite ? 14 : 1) * sizeJit,
      maxHp: type.hp * scale * (elite ? 14 : 1) * sizeJit,
      r: size / 2, size,
      // 同类敌人也有快有慢（0.75~1.25 倍），怪群自然拉开距离
      speedMul: (elite ? 0.55 : 1) * (0.75 + Math.random() * 0.5),
      elite: !!elite, slow: 0,
      shootT: type.shoot ? 1.5 + Math.random() * 2.5 : 0,
      flash: 0, hitCd: {}, wob: Math.random() * 6.28,
    });
  }

  function spawnRandomEnemy(g, elite) {
    const pool = currentPool(g);
    spawnEnemy(g, pool[Math.floor(Math.random() * pool.length)], null, elite);
  }

  function spawnBoss(g) {
    const def = BOSSES[g.bossIndex];
    const p = spawnPos();
    g.bosses.push({
      def, x: p.x, y: p.y, hp: def.hp, maxHp: def.hp, r: def.size / 2,
      flash: 0, hitCd: {}, wob: 0, slow: 0,
      abilityCd: 3, dashState: "idle", dashT: 0, dashDir: null,
      armorShell: false, armorT: 4,
    });
    g.bossIndex++;
    banner(g, def.name + " 来啦！！", 2.5);
    sfx.boss();
  }

  function banner(g, text, dur) { g.banner = { text, t: dur, max: dur }; }

  // ---------- 伤害 ----------
  function damageEnemy(g, e, dmg, srcKey, cd) {
    if (e.def && e.def.kind === "armor" && e.armorShell) {
      g.floats.push({ x: e.x, y: e.y - e.r, text: "格挡！", life: 0.6, color: "#888" });
      return;
    }
    const now = g.t;
    if (e.hitCd[srcKey] !== undefined && now - e.hitCd[srcKey] < cd) return;
    e.hitCd[srcKey] = now;
    // 遗物「洗牙」：对细菌类敌人伤害 +50%
    const cls = e.def ? e.def.cls : e.type.cls;
    if (g.relics.scaling && cls === "germ") dmg *= 1.5;
    e.hp -= dmg;
    e.flash = 0.12;
    sfx.hit();
    if (e.hp <= 0 && !e.dead) {
      if (e.def) killBoss(g, e);
      else killEnemy(g, e, true);
    }
  }

  function killEnemy(g, e, withDrops) {
    e.dead = true;
    g.kills++;
    // 遗物「补牙」：每 100 只回 1 颗心
    if (g.relics.filling) {
      g.fillKills++;
      if (g.fillKills >= 100) {
        g.fillKills = 0;
        if (g.player.hp < g.player.maxHp) {
          g.player.hp++;
          g.floats.push({ x: g.player.x, y: g.player.y - 30, text: "🩹 补牙生效 +1 ❤️", life: 1.2, color: "#e0507a" });
        }
      }
    }
    puffs(g, e.x, e.y, e.elite ? 12 : 5, "#a8e063");
    g.gems.push({ x: e.x, y: e.y, v: e.type.xp * (e.elite ? 3 : 1), t: 0 });
    if (!withDrops || g.mode === "tutorial") return;
    if (e.elite) {
      g.drops.push({ x: e.x, y: e.y, type: "chest" });
      g.coinDrops.push({ x: e.x + 24, y: e.y, v: 8, t: 0 });
      return;
    }
    if (Math.random() < 0.3) g.coinDrops.push({ x: e.x, y: e.y, v: 1, t: 0 });
    const roll = Math.random();
    if (roll < 0.02) g.drops.push({ x: e.x, y: e.y, type: "milk" });
    else if (roll < 0.032) g.drops.push({ x: e.x, y: e.y, type: "magnet" });
    else if (roll < 0.036) g.drops.push({ x: e.x, y: e.y, type: "dentist" });
  }

  function killBoss(g, b) {
    b.dead = true;
    g.kills++;
    puffs(g, b.x, b.y, 24, "#ffd166");
    g.shake = 0.35;
    if (g.mode === "tutorial") { tutorialComplete(g); return; }
    if (b.def.kind === "split") {
      for (let i = 0; i < 4; i++) {
        spawnEnemy(g, "slime", { x: b.x + (Math.random() - 0.5) * 120, y: b.y + (Math.random() - 0.5) * 120 });
      }
    }
    if (b.def.kind === "final") {
      endGame(g, "win");
      return;
    }
    banner(g, "打败了" + b.def.name + "！", 2);
    g.drops.push({ x: b.x, y: b.y, type: "chest" });
    g.drops.push({ x: b.x + 40, y: b.y, type: "milk" });
    g.coinDrops.push({ x: b.x - 40, y: b.y, v: 15, t: 0 });
    g.shopDelay = 1.6; // 稍等片刻再开诊所商店，让击败演出先播完
  }

  function puffs(g, x, y, n, color) {
    for (let i = 0; i < n; i++) {
      g.parts.push({
        x, y,
        vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180,
        life: 0.5, max: 0.5, color,
      });
    }
  }

  function hurtPlayer(g) {
    const p = g.player;
    if (p.invuln > 0) return;
    // 遗物「涂氟」：15% 几率完全躲开
    if (g.relics.fluor && Math.random() < 0.15) {
      p.invuln = 0.6;
      g.floats.push({ x: p.x, y: p.y - 30, text: "🧴 涂氟护体，躲开了！", life: 1, color: "#3bb8d8" });
      return;
    }
    if (p.shieldCharges > 0) {
      p.shieldCharges--;
      p.invuln = invulnTime(g);
      g.floats.push({ x: p.x, y: p.y - 30, text: "护盾抵挡！", life: 1, color: "#3bb8d8" });
      return;
    }
    p.hp--;
    p.invuln = invulnTime(g);
    g.shake = 0.25;
    sfx.hurt();
    if (p.hp <= 0) {
      // 教学关不会输：血量见底自动回满
      if (g.mode === "tutorial") {
        p.hp = p.maxHp;
        g.floats.push({ x: p.x, y: p.y - 30, text: "教学关不会输，满血复活！", life: 1.5, color: "#e0507a" });
        return;
      }
      endGame(g, "lose");
    }
  }

  // ---------- 宝箱与进化 ----------
  function evolvable(g) {
    for (const key of Object.keys(g.weapons)) {
      const w = g.weapons[key];
      if (!w.evolved && w.lv >= WEAPONS[key].max && (g.passives[PAIR[key]] || 0) > 0) return key;
    }
    return null;
  }

  function openChest(g) {
    sfx.chest();
    const evoKey = evolvable(g);
    if (evoKey) {
      g.weapons[evoKey].evolved = true;
      const def = WEAPONS[evoKey];
      banner(g, "🎉 " + def.name + " 进化成【" + def.evoName + "】！", 3);
      puffs(g, g.player.x, g.player.y, 20, "#ffd166");
      sfx.evolve();
      return;
    }
    // 没有可进化的：随机强化一个已拥有的武器/宝物
    const pool = [];
    for (const key of Object.keys(g.weapons)) {
      if (!g.weapons[key].evolved && g.weapons[key].lv < WEAPONS[key].max) pool.push({ kind: "w", key });
    }
    for (const key of Object.keys(g.passives)) {
      if (g.passives[key] < PASSIVES[key].max) pool.push({ kind: "p", key });
    }
    if (!pool.length) {
      g.player.hp = Math.min(g.player.maxHp, g.player.hp + 2);
      g.floats.push({ x: g.player.x, y: g.player.y - 30, text: "宝箱：回复 2 颗心！", life: 1.4, color: "#e0507a" });
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick.kind === "w") {
      g.weapons[pick.key].lv++;
      g.floats.push({ x: g.player.x, y: g.player.y - 30, text: "宝箱：" + WEAPONS[pick.key].name + " 升级！", life: 1.4, color: "#f0a020" });
    } else {
      applyPassive(g, pick.key);
      g.floats.push({ x: g.player.x, y: g.player.y - 30, text: "宝箱：" + PASSIVES[pick.key].name + " 升级！", life: 1.4, color: "#f0a020" });
    }
  }

  function applyPassive(g, key) {
    g.passives[key] = (g.passives[key] || 0) + 1;
    const p = g.player;
    if (key === "apple") { p.maxHp++; p.hp = Math.min(p.maxHp, p.hp + 1); }
    if (key === "shield" && p.shieldCharges < shieldMaxCharges(g)) p.shieldTimer = Math.min(p.shieldTimer || 1, 1);
  }

  // ---------- 升级选卡 ----------
  const cardsEl = document.getElementById("cards");
  const levelUpScreen = document.getElementById("levelUpScreen");

  function buildCardPool(g) {
    const pool = [];
    for (const key of Object.keys(WEAPONS)) {
      const w = g.weapons[key];
      if (!w) pool.push({ kind: "newW", key });
      else if (!w.evolved && w.lv < WEAPONS[key].max) pool.push({ kind: "upW", key });
    }
    for (const key of Object.keys(PASSIVES)) {
      const lv = g.passives[key] || 0;
      if (lv < PASSIVES[key].max) pool.push({ kind: key in g.passives ? "upP" : "newP", key });
    }
    if (g.player.hp < g.player.maxHp) pool.push({ kind: "milk" });
    return pool;
  }

  function showLevelUp(g) {
    state = "levelup";
    const pool = buildCardPool(g);
    const picks = [];
    while (picks.length < 3 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      picks.push(pool.splice(i, 1)[0]);
    }
    if (!picks.length) { state = "playing"; return; }
    cardsEl.innerHTML = "";
    for (const c of picks) {
      let icon, name, desc, lvText = "", pairText = "";
      if (c.kind === "milk") {
        icon = "🥛"; name = "牛奶补给"; desc = "立刻恢复 2 颗心";
      } else if (c.kind === "newW" || c.kind === "upW") {
        const def = WEAPONS[c.key];
        icon = def.icon; name = def.name;
        const lv = c.kind === "newW" ? 0 : g.weapons[c.key].lv;
        desc = c.kind === "newW" ? def.descNew : def.descs[lv - 1] || "威力提升";
        lvText = c.kind === "newW" ? "新武器！" : "Lv." + lv + "→" + (lv + 1);
        const pDef = PASSIVES[PAIR[c.key]];
        pairText = "进化搭档：" + pDef.icon + pDef.name + "（满级后开宝箱进化）";
      } else {
        const def = PASSIVES[c.key];
        icon = def.icon; name = def.name; desc = def.desc;
        const lv = g.passives[c.key] || 0;
        lvText = c.kind === "newP" ? "新宝物！" : "Lv." + lv + "→" + (lv + 1);
        const wKey = Object.keys(PAIR).find((k) => PAIR[k] === c.key);
        if (wKey) pairText = "可助 " + WEAPONS[wKey].icon + WEAPONS[wKey].name + " 进化";
      }
      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML =
        '<div class="icon">' + icon + '</div>' +
        '<div><div class="name">' + name + '</div><div class="desc">' + desc + '</div>' +
        (pairText ? '<div class="pair">' + pairText + "</div>" : "") +
        '</div><div class="lv">' + lvText + "</div>";
      div.addEventListener("click", () => applyCard(g, c));
      cardsEl.appendChild(div);
    }
    levelUpScreen.classList.remove("hidden");
  }

  function applyCard(g, c) {
    sfx.pick();
    if (c.kind === "milk") g.player.hp = Math.min(g.player.maxHp, g.player.hp + 2);
    else if (c.kind === "newW") g.weapons[c.key] = { lv: 1, evolved: false };
    else if (c.kind === "upW") g.weapons[c.key].lv++;
    else applyPassive(g, c.key);
    levelUpScreen.classList.add("hidden");
    state = "playing";
    last = performance.now();
  }

  // ---------- 诊所商店 ----------
  const shopScreen = document.getElementById("shopScreen");
  const relicCardsEl = document.getElementById("relicCards");
  const shopCoinsEl = document.getElementById("shopCoins");
  const shopHintEl = document.getElementById("shopHint");
  let shopOffers = [];

  function openShop(g) {
    state = "shop";
    const unowned = Object.keys(RELICS).filter((k) => !g.relics[k]);
    shopOffers = [];
    while (shopOffers.length < 3 && unowned.length) {
      const i = Math.floor(Math.random() * unowned.length);
      shopOffers.push(unowned.splice(i, 1)[0]);
    }
    if (!shopOffers.length) {
      g.player.hp = Math.min(g.player.maxHp, g.player.hp + 2);
      shopHintEl.innerHTML = "所有护牙治疗都做过啦！牙医送你 2 颗心 ❤️";
    } else {
      shopHintEl.innerHTML = "打败 boss 的奖励！用金币做个护牙治疗吧　<b id=\"shopCoins\">🪙 " + g.coins + "</b>";
    }
    renderShop(g);
    shopQuizBtn.classList.toggle("hidden", !!g.shopQuizDone);
    shopScreen.classList.remove("hidden");
    sfx.chest();
  }

  function renderShop(g) {
    const coinEl = document.getElementById("shopCoins");
    if (coinEl) coinEl.textContent = "🪙 " + g.coins;
    relicCardsEl.innerHTML = "";
    for (const key of shopOffers) {
      const r = RELICS[key];
      const owned = !!g.relics[key];
      const poor = !owned && g.coins < r.price;
      const div = document.createElement("div");
      div.className = "card" + (owned ? " sold" : poor ? " poor" : "");
      div.innerHTML =
        '<div class="icon">' + r.icon + '</div>' +
        '<div><div class="name">' + r.name + '</div><div class="desc">' + r.desc + "</div></div>" +
        '<div class="price">' + (owned ? "已获得 ✓" : "🪙 " + r.price) + "</div>";
      if (!owned && !poor) div.addEventListener("click", () => buyRelic(g, key));
      relicCardsEl.appendChild(div);
    }
  }

  function buyRelic(g, key) {
    const r = RELICS[key];
    if (g.relics[key] || g.coins < r.price) return;
    g.coins -= r.price;
    g.relics[key] = true;
    if (key === "checkup") {
      g.player.maxHp += 2;
      g.player.hp = g.player.maxHp;
    }
    if (key === "sealant") g.sealantT = 30;
    sfx.pick();
    renderShop(g);
  }

  function closeShop(g) {
    shopScreen.classList.add("hidden");
    state = "playing";
    last = performance.now();
  }
  document.getElementById("shopDoneBtn").addEventListener("click", () => closeShop(game));

  // ---------- 科普视频 + 答题 ----------
  const QUIZ = [
    { q: "每天应该刷几次牙？", opts: ["早晚各刷一次", "想起来才刷", "一周刷一次"], a: 0, why: "早晚各一次，每次至少 2 分钟，牙齿才干净。" },
    { q: "每次刷牙至少要刷多久？", opts: ["10 秒", "2 分钟", "刷一下就行"], a: 1, why: "至少 2 分钟，每颗牙的每个面都要刷到。" },
    { q: "吃完糖后最好马上做什么？", opts: ["再吃一颗", "睡一觉", "用清水漱漱口"], a: 2, why: "漱口能冲走糖分，蛀牙菌就没饭吃啦。" },
    { q: "牙刷够不到的牙缝用什么清理？", opts: ["牙线", "铁签子", "不用管"], a: 0, why: "牙线是牙缝清洁小能手，尖锐的东西会伤牙龈。" },
    { q: "多久应该找牙医检查一次牙齿？", opts: ["牙疼了才去", "每半年一次", "十年一次"], a: 1, why: "每半年检查一次，小问题早发现早处理。" },
    { q: "哪种牙膏能给牙齿穿上小盔甲？", opts: ["含氟牙膏", "只要是草莓味就行", "不用牙膏"], a: 0, why: "氟能加固牙齿表面，防蛀效果最好。" },
    { q: "睡前刷完牙还能吃东西吗？", opts: ["能吃一颗糖", "喝甜牛奶没事", "不能再吃啦"], a: 2, why: "刷完牙再吃东西等于白刷，蛀牙菌会开心一整夜。" },
    { q: "乳牙掉了以后会长出什么？", opts: ["恒牙", "新的乳牙", "什么都不长"], a: 0, why: "恒牙只有一副，要用一辈子，更要好好保护。" },
    { q: "哪种饮料最容易让牙齿蛀掉？", opts: ["白开水", "甜甜的碳酸饮料", "无糖牛奶"], a: 1, why: "又甜又酸的碳酸饮料是蛀牙菌的最爱。" },
    { q: "用牙齿咬瓶盖、咬硬壳对不对？", opts: ["牙齿很硬没关系", "不对，牙齿会崩裂", "咬小的没事"], a: 1, why: "牙齿虽然硬但是脆，崩掉一块就长不回来了。" },
  ];

  const quizScreen = document.getElementById("quizScreen");
  const videoBox = document.getElementById("videoBox");
  const quizBody = document.getElementById("quizBody");
  const quizQEl = document.getElementById("quizQ");
  const quizOptsEl = document.getElementById("quizOpts");
  const quizFbEl = document.getElementById("quizFb");
  const quizNextBtn = document.getElementById("quizNextBtn");
  let quizWin = null, quizVideoTimer = null;

  function openQuiz(prize, onWin) {
    quizWin = onWin;
    document.getElementById("quizPrize").textContent = prize;
    quizScreen.classList.remove("hidden");
    quizBody.classList.add("hidden");
    videoBox.classList.remove("hidden");
    playQuizVideo();
  }

  // 真实科普视频放到 assets/quiz.mp4 即自动播放；没有就用占位画面
  function playQuizVideo() {
    videoBox.innerHTML = "";
    const v = document.createElement("video");
    v.src = "assets/quiz.mp4";
    v.playsInline = true;
    v.autoplay = true;
    v.addEventListener("error", quizPlaceholder);
    v.addEventListener("ended", showQuizQuestion);
    videoBox.appendChild(v);
  }

  function quizPlaceholder() {
    if (!quizBody.classList.contains("hidden")) return; // 已经在答题了
    let s = 3;
    videoBox.innerHTML =
      '<div class="videoInner"><div class="big">🎬</div>科普视频（占位）<br>认真看完，等下要答题哦～<br><b id="videoCd"></b></div>';
    const cd = document.getElementById("videoCd");
    cd.textContent = s + " 秒后出题…";
    quizVideoTimer = setInterval(() => {
      s--;
      if (s <= 0) showQuizQuestion();
      else cd.textContent = s + " 秒后出题…";
    }, 1000);
  }

  function showQuizQuestion() {
    if (quizVideoTimer) { clearInterval(quizVideoTimer); quizVideoTimer = null; }
    videoBox.classList.add("hidden");
    videoBox.innerHTML = "";
    quizBody.classList.remove("hidden");
    quizFbEl.classList.add("hidden");
    quizNextBtn.classList.add("hidden");
    const item = QUIZ[Math.floor(Math.random() * QUIZ.length)];
    quizOptsEl.dataset.a = item.a; // 自动化测试用
    quizQEl.textContent = "📝 " + item.q;
    quizOptsEl.innerHTML = "";
    item.opts.forEach((opt, i) => {
      const b = document.createElement("button");
      b.className = "quizOpt";
      b.textContent = "ABC"[i] + ". " + opt;
      b.addEventListener("click", () => answerQuiz(item, i, b));
      quizOptsEl.appendChild(b);
    });
  }

  function answerQuiz(item, i, btn) {
    const btns = quizOptsEl.querySelectorAll(".quizOpt");
    btns.forEach((b) => (b.disabled = true));
    btns[item.a].classList.add("right");
    quizFbEl.classList.remove("hidden");
    quizNextBtn.classList.remove("hidden");
    if (i === item.a) {
      sfx.pick();
      quizFbEl.textContent = "✅ 答对啦！" + item.why;
      quizNextBtn.textContent = "领取奖励 🎁";
      quizNextBtn.onclick = () => { closeQuiz(); if (quizWin) quizWin(); };
    } else {
      sfx.hurt();
      btn.classList.add("wrong");
      quizFbEl.textContent = "❌ 正确答案是：" + item.opts[item.a] + "。" + item.why;
      quizNextBtn.textContent = "换一题再试";
      quizNextBtn.onclick = () => showQuizQuestion();
    }
  }

  function closeQuiz() {
    if (quizVideoTimer) { clearInterval(quizVideoTimer); quizVideoTimer = null; }
    videoBox.innerHTML = "";
    quizScreen.classList.add("hidden");
  }
  document.getElementById("quizCancelBtn").addEventListener("click", closeQuiz);

  // 商店：答题免费得遗物（每次进店限一次）
  const shopQuizBtn = document.getElementById("shopQuizBtn");
  shopQuizBtn.addEventListener("click", () => {
    openQuiz("一件免费遗物", () => {
      const g = game;
      g.shopQuizDone = true;
      shopQuizBtn.classList.add("hidden");
      const unowned = Object.keys(RELICS).filter((k) => !g.relics[k]);
      if (unowned.length) {
        const key = unowned[Math.floor(Math.random() * unowned.length)];
        g.relics[key] = true;
        if (key === "checkup") { g.player.maxHp += 2; g.player.hp = g.player.maxHp; }
        if (key === "sealant") g.sealantT = 30;
        shopHintEl.innerHTML = "🎁 答对啦！牙医送你 <b>" + RELICS[key].icon + " " + RELICS[key].name + "</b>！";
      } else {
        g.coins += 40;
        shopHintEl.innerHTML = "🎁 答对啦！遗物集齐了，牙医送你 <b>🪙 40 金币</b>！";
      }
      renderShop(g);
      sfx.chest();
    });
  });

  // 结算界面：答题复活（每局限一次）
  const reviveBtn = document.getElementById("reviveBtn");
  reviveBtn.addEventListener("click", () => openQuiz("复活机会", () => doRevive(game)));

  function doRevive(g) {
    g.reviveUsed = true;
    g.result = null;
    g.player.hp = g.player.maxHp;
    g.player.invuln = 3;
    g.enemies = [];
    g.eshots = [];
    g.puddles = [];
    endScreen.classList.add("hidden");
    pauseBtn.classList.remove("hidden");
    banner(g, "💖 复活成功！继续保卫牙齿！", 2.2);
    state = "playing";
    last = performance.now();
    sfx.victory();
  }

  // ---------- 结算 ----------
  const endScreen = document.getElementById("endScreen");
  function endGame(g, result) {
    g.result = result;
    state = "end";
    pauseBtn.classList.add("hidden");
    const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
    const mins = Math.floor(g.t / 60), secs = Math.floor(g.t % 60);
    nextRunMode = "normal";
    document.getElementById("retryBtn").textContent = "再来一局";
    document.getElementById("endEmoji").textContent = result === "win" ? "🏆" : "🥺";
    document.getElementById("endTitle").textContent =
      result === "win" ? "击败蛀牙魔王，牙齿保住啦！" : "牙齿被蛀了…再试一次！";
    document.getElementById("endStats").innerHTML =
      "坚持 <b>" + mins + " 分 " + secs + " 秒</b> ｜ 消灭 <b>" + g.kills + "</b> ｜ 达到 <b>Lv." + g.level + "</b><br>" +
      "打败 boss <b>" + (g.bossIndex - g.bosses.filter((b) => !b.dead).length) + "/10</b> 个";
    document.getElementById("endTip").textContent = "🌟 护牙小贴士：" + tip;
    // 输了且本局没复活过：可以看视频答题复活
    reviveBtn.classList.toggle("hidden", !(result === "lose" && !g.reviveUsed));
    endScreen.classList.remove("hidden");
    (result === "win" ? sfx.victory : sfx.defeat)();
  }

  // ---------- 教学关（第 1 关）：四步走完所有操作 ----------
  function updateTutorial(g, dt) {
    const t = g.tut;
    const p = g.player;
    if (t.step === 0) {
      t.hint = "👆 按住屏幕拖动，移动小牙齿！";
      if (moveVector().mag > 0) t.moveT += dt;
      if (t.moveT > 1.2) {
        t.step = 1;
        t.baseKills = g.kills;
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          spawnEnemy(g, "germ", { x: p.x + Math.cos(a) * 240, y: p.y + Math.sin(a) * 240 });
          const e = g.enemies[g.enemies.length - 1];
          e.speedMul = 0.55;
          e.hp = e.maxHp = 1;
        }
      }
    } else if (t.step === 1) {
      t.hint = "🪥 牙刷会自动攻击！靠近消灭这些蛀牙菌！";
      if (g.kills >= t.baseKills + 5 && g.enemies.length === 0) {
        t.step = 2;
      }
    } else if (t.step === 2) {
      t.hint = "✨ 捡起星星攒经验，满了就能升级选法宝！";
      if (g.level >= 2) t.step = 3;
    } else if (t.step === 3) {
      t.step = 4;
      const def = { sprite: "boss1", name: "小小蛀牙菌", hp: 25, size: 80, speed: 26, kind: "none", cls: "germ" };
      const pos = spawnPos();
      g.bosses.push({
        def, x: pos.x, y: pos.y, hp: def.hp, maxHp: def.hp, r: def.size / 2,
        flash: 0, hitCd: {}, wob: 0, slow: 0,
        abilityCd: 99, dashState: "idle", dashT: 0, dashDir: null,
        armorShell: false, armorT: 99,
      });
      banner(g, "最后考验：小小蛀牙菌 来啦！", 2.5);
      sfx.boss();
    } else if (t.step === 4) {
      t.hint = "⚔️ 打败小小蛀牙菌，完成教学！";
    }
  }

  function tutorialComplete(g) {
    try { localStorage.setItem("toothTutorialDone", "1"); } catch (e) {}
    nextRunMode = "normal";
    state = "end";
    pauseBtn.classList.add("hidden");
    document.getElementById("endEmoji").textContent = "🎓";
    document.getElementById("endTitle").textContent = "第 1 关（教学）完成！";
    document.getElementById("endStats").innerHTML = "操作全部掌握！正式冒险有 <b>10 个 boss</b> 在等你～";
    document.getElementById("endTip").textContent = "🌟 护牙小贴士：" + TIPS[Math.floor(Math.random() * TIPS.length)];
    document.getElementById("retryBtn").textContent = "进入第 2 关：正式冒险！";
    reviveBtn.classList.add("hidden");
    endScreen.classList.remove("hidden");
    sfx.victory();
  }

  // ---------- Boss 技能 ----------
  function bossShoot(g, b, count, speed, spread) {
    const p = g.player;
    const base = Math.atan2(p.y - b.y, p.x - b.x);
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * spread;
      g.eshots.push({
        x: b.x, y: b.y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 5, r: 10, sprite: b.def.kind === "freeze" ? "icecream" : "candy",
      });
    }
  }

  function updateBoss(g, b, dt) {
    const p = g.player;
    const kind = b.def.kind;
    const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
    let speed = b.def.speed;

    // 冲刺状态机（dash / final）
    if (kind === "dash" || kind === "final") {
      b.dashT -= dt;
      if (b.dashState === "idle" && b.dashT <= 0) {
        b.dashState = "telegraph";
        b.dashT = 0.8;
      } else if (b.dashState === "telegraph" && b.dashT <= 0) {
        b.dashState = "dashing";
        b.dashT = 0.55;
        b.dashDir = { x: (p.x - b.x) / d, y: (p.y - b.y) / d };
      } else if (b.dashState === "dashing" && b.dashT <= 0) {
        b.dashState = "idle";
        b.dashT = kind === "final" ? 8 : 5;
      }
      if (b.dashState === "dashing") {
        b.x += b.dashDir.x * 430 * dt;
        b.y += b.dashDir.y * 430 * dt;
      }
      if (b.dashState === "telegraph") speed = 0;
    }

    // 护甲循环
    if (kind === "armor") {
      b.armorT -= dt;
      if (b.armorT <= 0) {
        b.armorShell = !b.armorShell;
        b.armorT = b.armorShell ? 3 : 4;
      }
    }

    // 通用技能计时
    b.abilityCd -= dt;
    if (b.abilityCd <= 0) {
      if (kind === "summon") {
        b.abilityCd = 5;
        for (let i = 0; i < 2; i++) spawnEnemy(g, "germ", { x: b.x + (Math.random() - 0.5) * 90, y: b.y + (Math.random() - 0.5) * 90 });
      } else if (kind === "shoot") {
        b.abilityCd = 3.5;
        bossShoot(g, b, 3, 150, 0.35);
      } else if (kind === "shoot2") {
        b.abilityCd = 3;
        bossShoot(g, b, 5, 175, 0.3);
      } else if (kind === "puddle") {
        b.abilityCd = 3.5;
        g.puddles.push({ x: b.x, y: b.y, r: 55, life: 8 });
      } else if (kind === "freeze") {
        b.abilityCd = 5;
        bossShoot(g, b, 1, 130, 0);
      } else if (kind === "teleport") {
        b.abilityCd = 6;
        const a = Math.random() * Math.PI * 2, dist = 180 + Math.random() * 80;
        puffs(g, b.x, b.y, 8, "#b78bd4");
        for (let i = 0; i < 3; i++) g.puddles.push({ x: b.x + (Math.random() - 0.5) * 60, y: b.y + (Math.random() - 0.5) * 60, r: 40, life: 6 });
        b.x = Math.max(40, Math.min(W - 40, p.x + Math.cos(a) * dist));
        b.y = Math.max(40, Math.min(H - 40, p.y + Math.sin(a) * dist));
        puffs(g, b.x, b.y, 8, "#b78bd4");
      } else if (kind === "final") {
        b.abilityCd = 4;
        bossShoot(g, b, 3, 160, 0.35);
        if (Math.random() < 0.5) for (let i = 0; i < 2; i++) spawnEnemy(g, "germ", { x: b.x, y: b.y });
      } else {
        b.abilityCd = 5;
      }
    }

    // 追踪移动（冲刺中不追踪）
    if (b.dashState !== "dashing") {
      b.x += ((p.x - b.x) / d) * speed * dt;
      b.y += ((p.y - b.y) / d) * speed * dt;
    }
    b.wob += dt * 4;
    if (b.flash > 0) b.flash -= dt;

    if (d < b.r * 0.8 + p.r) hurtPlayer(g);
  }

  // ---------- 主更新 ----------
  function update(g, dt) {
    g.t += dt;
    const p = g.player;

    // 玩家减速效果（酸蚀水洼 / 冰雪光环）
    let speedMul = 1;
    for (const pd of g.puddles) {
      if (Math.hypot(p.x - pd.x, p.y - pd.y) < pd.r + p.r) { speedMul = Math.min(speedMul, 0.55); break; }
    }
    for (const b of g.bosses) {
      if (b.def.kind === "freeze" && Math.hypot(p.x - b.x, p.y - b.y) < 170) speedMul = Math.min(speedMul, 0.65);
    }

    const mv = moveVector();
    if (mv.mag > 0) p.facing = { x: mv.x, y: mv.y };
    p.x += mv.x * mv.mag * moveSpeed(g) * speedMul * dt;
    p.y += mv.y * mv.mag * moveSpeed(g) * speedMul * dt;
    p.x = Math.max(p.r, Math.min(W - p.r, p.x));
    p.y = Math.max(p.r, Math.min(H - p.r, p.y));
    if (p.invuln > 0) p.invuln -= dt;
    if (g.shake > 0) g.shake -= dt;
    if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }

    // 护盾恢复
    if ((g.passives.shield || 0) > 0 && p.shieldCharges < shieldMaxCharges(g)) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0) {
        p.shieldCharges++;
        p.shieldTimer = shieldRecharge(g);
      }
    }

    // 遗物「窝沟封闭」：每 30 秒自动获得一层护盾
    if (g.relics.sealant) {
      g.sealantT -= dt;
      if (g.sealantT <= 0) {
        g.sealantT = 30;
        if (p.shieldCharges < shieldMaxCharges(g)) {
          p.shieldCharges++;
          g.floats.push({ x: p.x, y: p.y - 30, text: "🔰 窝沟封闭生效！", life: 1.2, color: "#3bb8d8" });
        }
      }
    }

    // boss 击败后延迟开诊所商店
    if (g.shopDelay > 0) {
      g.shopDelay -= dt;
      if (g.shopDelay <= 0) { openShop(g); return; }
    }

    // ---- 刷怪与 boss 时间表（教学关走脚本，不走正常刷怪） ----
    if (g.mode === "tutorial") {
      updateTutorial(g, dt);
    } else {
      if (g.bossIndex < BOSSES.length && g.t >= (g.bossIndex + 1) * BOSS_GAP) spawnBoss(g);

      g.spawnCd -= dt;
      if (g.spawnCd <= 0) {
        const ramp = Math.min(g.t / 600, 1);
        g.spawnCd = 1.5 - ramp * 1.1;
        const n = g.t > 600 ? 3 : g.t > 300 ? 2 : 1;
        for (let i = 0; i < n; i++) spawnRandomEnemy(g);
      }
      g.eliteCd -= dt;
      if (g.eliteCd <= 0 && g.t > 70) {
        g.eliteCd = 55;
        spawnRandomEnemy(g, true);
        banner(g, "⚠️ 精英怪出现了！打倒它有宝箱！", 1.8);
      }
    }

    // ---- 武器 ----
    const bs = brushStats(g);
    let brushTips = [];
    if (bs) {
      g.brushAngle += bs.spin * dt;
      for (let i = 0; i < bs.count; i++) {
        const a = g.brushAngle + (i * Math.PI * 2) / bs.count;
        brushTips.push({ x: p.x + Math.cos(a) * bs.orbit, y: p.y + Math.sin(a) * bs.orbit });
      }
    }

    const rs = rinseStats(g);
    if (rs) {
      g.cds.rinse = (g.cds.rinse || 0.5) - dt;
      if (g.cds.rinse <= 0) {
        g.cds.rinse = rs.cd;
        g.rings.push({ x: p.x, y: p.y, r: 20, maxR: rs.maxR, dmg: rs.dmg, id: Math.random() });
        if (rs.double) g.rings.push({ x: p.x, y: p.y, r: -50, maxR: rs.maxR, dmg: rs.dmg, id: Math.random() });
      }
    }
    for (const ring of g.rings) ring.r += 250 * dt;
    g.rings = g.rings.filter((r) => r.r < r.maxR);

    const allTargets = g.enemies.concat(g.bosses);

    const fs = flossStats(g);
    if (fs) {
      g.cds.floss = (g.cds.floss || 0.5) - dt;
      if (g.cds.floss <= 0 && allTargets.length) {
        g.cds.floss = fs.cd;
        if (fs.volley) {
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + g.brushAngle * 0.3;
            g.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, pierce: fs.pierce, dmg: fs.dmg, id: Math.random(), life: 2, sprite: "floss" });
          }
        } else {
          let nearest = null, best = 1e9;
          for (const e of allTargets) {
            const dd = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
            if (dd < best) { best = dd; nearest = e; }
          }
          const d = Math.hypot(nearest.x - p.x, nearest.y - p.y) || 1;
          g.shots.push({ x: p.x, y: p.y, vx: ((nearest.x - p.x) / d) * 430, vy: ((nearest.y - p.y) / d) * 430, pierce: fs.pierce, dmg: fs.dmg, id: Math.random(), life: 2, sprite: "floss" });
        }
      }
    }

    const js = jetStats(g);
    if (js) {
      g.cds.jet = (g.cds.jet || 0.8) - dt;
      if (g.cds.jet <= 0) {
        g.cds.jet = js.cd;
        g.shots.push({ x: p.x, y: p.y, vx: p.facing.x * js.speed, vy: p.facing.y * js.speed, pierce: 999, dmg: js.dmg, id: Math.random(), life: 1.6, sprite: "jet", big: js.r });
      }
    }

    const gs = gumStats(g);
    if (gs) {
      g.cds.gum = (g.cds.gum || 0.5) - dt;
      if (g.cds.gum <= 0 && mv.mag > 0) {
        const bx = p.x - p.facing.x * 30, by = p.y - p.facing.y * 30;
        // 与上一个泡泡保持距离，避免原地堆叠成一片遮罩
        if (!g.lastBubble || Math.hypot(bx - g.lastBubble.x, by - g.lastBubble.y) > gs.r * 1.1) {
          g.cds.gum = gs.cd;
          g.bubbles.push({ x: bx, y: by, r: gs.r, life: gs.life, maxLife: gs.life, dps: gs.dps, id: Math.random() });
          g.lastBubble = { x: bx, y: by };
        }
      }
    }
    for (const bb of g.bubbles) bb.life -= dt;
    g.bubbles = g.bubbles.filter((b) => b.life > 0);

    const ls = lightStats(g);
    if (ls) g.lightAngle += ls.spin * dt;

    for (const s of g.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
    g.shots = g.shots.filter((s) => s.life > 0 && s.pierce > 0 && s.x > -60 && s.x < W + 60 && s.y > -60 && s.y < H + 60);

    // ---- 敌人移动与受击 ----
    for (const e of g.enemies) {
      let slowMul = 1;
      for (const bb of g.bubbles) {
        if (Math.hypot(e.x - bb.x, e.y - bb.y) < bb.r + e.r) {
          slowMul = 0.5;
          if (bb.dps) damageEnemy(g, e, bb.dps * 0.3, "bub" + bb.id, 0.3);
        }
      }
      if (gs && gs.aura && Math.hypot(e.x - p.x, e.y - p.y) < gs.aura + e.r) {
        slowMul = Math.min(slowMul, 0.5);
        damageEnemy(g, e, gs.auraDps * 0.3, "aura", 0.3);
      }
      const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
      const sh = e.type.shoot;
      // 远程怪：保持距离站桩开火；近战怪：一直追
      if (!sh || d > sh.standoff) {
        const sp = e.type.speed * e.speedMul * slowMul;
        e.x += ((p.x - e.x) / d) * sp * dt;
        e.y += ((p.y - e.y) / d) * sp * dt;
      }
      if (sh) {
        e.shootT -= dt * slowMul;
        if (e.shootT <= 0 && d < sh.standoff + 140) {
          e.shootT = sh.cd * (0.85 + Math.random() * 0.3);
          g.eshots.push({
            x: e.x, y: e.y,
            vx: ((p.x - e.x) / d) * sh.speed, vy: ((p.y - e.y) / d) * sh.speed,
            life: 5, r: 9, color: sh.color,
          });
        }
      }
      e.wob += dt * 5;
      if (e.flash > 0) e.flash -= dt;
      if (d < e.r + p.r) hurtPlayer(g);
    }

    // ---- 各武器对所有目标结算 ----
    for (const e of allTargets) {
      if (bs) {
        for (let i = 0; i < brushTips.length; i++) {
          const b = brushTips[i];
          if (Math.hypot(b.x - e.x, b.y - e.y) < bs.size / 2 + e.r) damageEnemy(g, e, bs.dmg, "brush" + i, 0.45);
        }
      }
      for (const ring of g.rings) {
        if (ring.r > 0 && Math.abs(Math.hypot(e.x - ring.x, e.y - ring.y) - ring.r) < 28) {
          damageEnemy(g, e, ring.dmg, "ring" + ring.id, 9);
        }
      }
      for (const s of g.shots) {
        const hitR = (s.big || 12) + e.r;
        if (s.pierce > 0 && Math.hypot(s.x - e.x, s.y - e.y) < hitR) {
          const before = e.hitCd["shot" + s.id];
          damageEnemy(g, e, s.dmg, "shot" + s.id, 9);
          if (before === undefined && s.pierce < 900) s.pierce--;
        }
      }
      if (ls) {
        for (let bi = 0; bi < ls.beams; bi++) {
          const a = g.lightAngle + bi * Math.PI;
          const dx = Math.cos(a), dy = Math.sin(a);
          const px = e.x - p.x, py = e.y - p.y;
          const proj = px * dx + py * dy;
          if (proj > 0 && proj < ls.len) {
            const dist = Math.abs(px * dy - py * dx);
            if (dist < ls.width / 2 + e.r) damageEnemy(g, e, ls.dps * 0.25, "light" + bi, 0.25);
          }
        }
      }
    }
    g.enemies = g.enemies.filter((e) => !e.dead);

    // ---- Boss ----
    for (const b of g.bosses) if (!b.dead) updateBoss(g, b, dt);
    g.bosses = g.bosses.filter((b) => !b.dead);

    // ---- 敌方弹幕 ----
    for (const s of g.eshots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (Math.hypot(s.x - p.x, s.y - p.y) < s.r + p.r) { s.life = 0; hurtPlayer(g); }
    }
    g.eshots = g.eshots.filter((s) => s.life > 0);

    // ---- 水洼 ----
    for (const pd of g.puddles) pd.life -= dt;
    g.puddles = g.puddles.filter((pd) => pd.life > 0);

    // ---- 掉落物 ----
    for (const dr of g.drops) {
      if (Math.hypot(p.x - dr.x, p.y - dr.y) < p.r + 20) {
        dr.dead = true;
        if (dr.type === "milk") {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          g.floats.push({ x: dr.x, y: dr.y - 20, text: "+1 ❤️", life: 1, color: "#e0507a" });
          sfx.collect();
        } else if (dr.type === "magnet") {
          for (const gem of g.gems) gem.mag = true;
          for (const c of g.coinDrops) c.mag = true;
          g.floats.push({ x: dr.x, y: dr.y - 20, text: "星星和金币都飞过来啦！", life: 1.2, color: "#3bb8d8" });
          sfx.collect();
        } else if (dr.type === "dentist") {
          banner(g, "🧑‍⚕️ 牙医来了！细菌一扫而空！", 2.2);
          sfx.dentist();
          g.shake = 0.3;
          for (const e of g.enemies) {
            if (!e.dead) {
              e.dead = true;
              g.kills++;
              g.xp += e.type.xp;
              puffs(g, e.x, e.y, 3, "#7ad1e8");
            }
          }
          g.enemies = [];
        } else if (dr.type === "chest") {
          openChest(g);
        }
      }
    }
    g.drops = g.drops.filter((d) => !d.dead);

    // ---- 经验星星 ----
    const mr = magnetR(g);
    for (const gem of g.gems) {
      gem.t += dt;
      const d = Math.hypot(p.x - gem.x, p.y - gem.y);
      if (gem.mag || d < mr) {
        const pull = (gem.mag ? 620 : 400) * dt;
        gem.x += ((p.x - gem.x) / (d || 1)) * pull;
        gem.y += ((p.y - gem.y) / (d || 1)) * pull;
      }
      if (d < p.r + 12) {
        gem.dead = true;
        g.xp += gem.v;
        sfx.collect();
      }
    }
    g.gems = g.gems.filter((x) => !x.dead);

    // ---- 金币 ----
    for (const c of g.coinDrops) {
      c.t += dt;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (c.mag || d < mr) {
        const pull = (c.mag ? 620 : 400) * dt;
        c.x += ((p.x - c.x) / (d || 1)) * pull;
        c.y += ((p.y - c.y) / (d || 1)) * pull;
      }
      if (d < p.r + 12) {
        c.dead = true;
        g.coins += c.v;
        tone(1175, 0.07, "sine", 0.06);
      }
    }
    g.coinDrops = g.coinDrops.filter((x) => !x.dead);

    // ---- 升级 ----
    if (g.xp >= g.xpNeed && state === "playing") {
      g.xp -= g.xpNeed;
      g.level++;
      g.xpNeed = Math.floor(4 + g.level * 3.2);
      sfx.levelup();
      showLevelUp(g);
    }

    // ---- 粒子与飘字 ----
    for (const pt of g.parts) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    g.parts = g.parts.filter((x) => x.life > 0);
    for (const f of g.floats) { f.y -= 30 * dt; f.life -= dt; }
    g.floats = g.floats.filter((x) => x.life > 0);
  }

  // ---------- 绘制 ----------
  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#ffc9d6");
    grad.addColorStop(0.5, "#ffe3ea");
    grad.addColorStop(1, "#ffc9d6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    const tw = 46, gap = 6;
    for (let x = 8; x < W; x += tw + gap) {
      roundRect(x, -14, tw, 40, 12);
      roundRect(x + 20, H - 26, tw, 40, 12);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  }

  function draw(g) {
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    drawBackground();
    const p = g.player;

    // 水洼
    for (const pd of g.puddles) {
      ctx.fillStyle = "rgba(140,90,40,0.3)";
      ctx.beginPath();
      ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 木糖醇泡泡：只画镂空虚线圈+小泡点，不做面积填充，避免遮挡视线
    for (const bb of g.bubbles) {
      const fade = Math.min(bb.life / 1.2, 1);
      ctx.globalAlpha = fade * 0.7;
      ctx.strokeStyle = "#6ecd96";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#8fdcae";
      for (let i = 0; i < 3; i++) {
        const a = bb.id * 40 + i * 2.09 + bb.life * 1.5;
        ctx.beginPath();
        ctx.arc(bb.x + Math.cos(a) * bb.r * 0.5, bb.y + Math.sin(a) * bb.r * 0.5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 泡泡结界（进化态光环）：同样只画镂空圈
    const gsD = gumStats(g);
    if (gsD && gsD.aura) {
      ctx.strokeStyle = "rgba(110,205,150,0.65)";
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, gsD.aura, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 蓝光灯光柱
    const lsD = lightStats(g);
    if (lsD) {
      for (let bi = 0; bi < lsD.beams; bi++) {
        const a = g.lightAngle + bi * Math.PI;
        const grad2 = ctx.createLinearGradient(p.x, p.y, p.x + Math.cos(a) * lsD.len, p.y + Math.sin(a) * lsD.len);
        grad2.addColorStop(0, "rgba(90,180,255,0.75)");
        grad2.addColorStop(1, "rgba(90,180,255,0)");
        ctx.strokeStyle = grad2;
        ctx.lineWidth = lsD.width;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * lsD.len, p.y + Math.sin(a) * lsD.len);
        ctx.stroke();
      }
    }

    // 漱口水水波
    for (const ring of g.rings) {
      if (ring.r <= 0) continue;
      ctx.strokeStyle = "rgba(80,190,230,0.65)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 经验点：醒目的绿色发光小点
    for (const gem of g.gems) {
      const r = (gem.v >= 3 ? 7 : 5.5) + Math.sin(gem.t * 6) * 1;
      ctx.fillStyle = "rgba(61,220,132,0.3)";
      ctx.beginPath();
      ctx.arc(gem.x, gem.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2ecc71";
      ctx.beginPath();
      ctx.arc(gem.x, gem.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.arc(gem.x - r * 0.25, gem.y - r * 0.25, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    // 金币与掉落物
    for (const c of g.coinDrops) drawSprite("coin", c.x, c.y, (c.v > 1 ? 28 : 20) + Math.sin(c.t * 5) * 2);
    for (const dr of g.drops) drawSprite(dr.type, dr.x, dr.y, dr.type === "chest" ? 40 : 34);

    // 敌人
    for (const e of g.enemies) {
      const bob = Math.sin(e.wob) * 3;
      if (e.elite) {
        ctx.strokeStyle = "rgba(255,190,40,0.9)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y + bob, e.r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (e.flash > 0) ctx.globalAlpha = 0.55;
      drawSprite(e.type.sprite, e.x, e.y + bob, e.size);
      ctx.globalAlpha = 1;
    }

    // Boss
    for (const b of g.bosses) {
      if (b.flash > 0) ctx.globalAlpha = 0.6;
      if (b.def.kind === "armor" && b.armorShell) ctx.globalAlpha = 0.85;
      if (b.dashState === "telegraph") {
        ctx.strokeStyle = "rgba(230,60,60,0.8)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 10 + Math.sin(g.t * 20) * 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawSprite(b.def.sprite, b.x, b.y, b.def.size);
      ctx.globalAlpha = 1;
      if (b.def.kind === "armor" && b.armorShell) {
        ctx.strokeStyle = "rgba(120,120,130,0.9)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (b.def.kind === "freeze") {
        ctx.strokeStyle = "rgba(150,220,255,0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 170, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawSprite("crown", b.x, b.y - b.r - 16, 40);
    }

    // 弹幕（boss 弹用贴图，小怪弹用醒目的圆点）
    for (const s of g.eshots) {
      if (s.color) {
        ctx.fillStyle = s.color;
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        drawSprite(s.sprite, s.x, s.y, 24);
      }
    }
    for (const s of g.shots) {
      if (s.sprite === "jet") {
        ctx.strokeStyle = "rgba(80,170,255,0.85)";
        ctx.lineWidth = (s.big || 12) * 1.4;
        ctx.lineCap = "round";
        const len = 34;
        const vl = Math.hypot(s.vx, s.vy) || 1;
        ctx.beginPath();
        ctx.moveTo(s.x - (s.vx / vl) * len, s.y - (s.vy / vl) * len);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      } else {
        drawSprite(s.sprite, s.x, s.y, 22, Math.atan2(s.vy, s.vx));
      }
    }

    // 护盾
    if (p.shieldCharges > 0) {
      ctx.strokeStyle = p.shieldCharges >= 2 ? "rgba(60,200,240,0.95)" : "rgba(60,200,240,0.6)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 主角
    if (!(p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0)) drawSprite("tooth", p.x, p.y, 46);

    // 牙刷
    const bsD = brushStats(g);
    if (bsD) {
      for (let i = 0; i < bsD.count; i++) {
        const a = g.brushAngle + (i * Math.PI * 2) / bsD.count;
        if (g.weapons.brush.evolved) {
          ctx.save();
          ctx.shadowColor = "#ffd166";
          ctx.shadowBlur = 14;
          drawSprite("brush", p.x + Math.cos(a) * bsD.orbit, p.y + Math.sin(a) * bsD.orbit, bsD.size, a + Math.PI / 2);
          ctx.restore();
        } else {
          drawSprite("brush", p.x + Math.cos(a) * bsD.orbit, p.y + Math.sin(a) * bsD.orbit, bsD.size, a + Math.PI / 2);
        }
      }
    }

    // 粒子
    for (const pt of g.parts) {
      ctx.globalAlpha = pt.life / pt.max;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 飘字
    for (const f of g.floats) {
      ctx.globalAlpha = Math.min(f.life, 1);
      ctx.fillStyle = f.color;
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // 摇杆指示
    if (input.active && state === "playing") {
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(input.sx, input.sy, 40, 0, Math.PI * 2);
      ctx.stroke();
      const jx = input.cx - input.sx, jy = input.cy - input.sy;
      const len = Math.hypot(jx, jy) || 1;
      const cl = Math.min(len, 40);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.arc(input.sx + (jx / len) * cl, input.sy + (jy / len) * cl, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    drawHUD(g);
    ctx.restore();
  }

  function drawHUD(g) {
    const p = g.player;
    const top = 12;

    // 血量
    ctx.font = "20px serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let hearts = "";
    for (let i = 0; i < p.maxHp; i++) hearts += i < p.hp ? "❤️" : "🤍";
    ctx.fillText(hearts, 12, top);
    if (p.shieldCharges > 0) ctx.fillText("🛡️".repeat(p.shieldCharges), 12, top + 26);

    // 经验条
    const barW = Math.min(W - 230, 250);
    const bx = (W - barW) / 2;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillRect(bx, top + 2, barW, 12);
    ctx.fillStyle = "#f0b429";
    ctx.fillRect(bx, top + 2, barW * Math.min(g.xp / g.xpNeed, 1), 12);
    ctx.fillStyle = "#8a6a72";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Lv." + g.level, bx + barW / 2, top + 18);

    // 计时 + 下一个 boss（教学关显示教学提示）
    const mins = Math.floor(g.t / 60), secs = Math.floor(g.t % 60);
    ctx.font = "bold 15px sans-serif";
    ctx.fillStyle = "#c9406b";
    if (g.mode === "tutorial") {
      ctx.fillText("第 1 关 · 教学", W / 2, top + 36);
      if (g.tut.hint) {
        ctx.font = "bold 16px sans-serif";
        const tw = ctx.measureText(g.tut.hint).width;
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        roundRect(W / 2 - tw / 2 - 16, top + 58, tw + 32, 36, 18);
        ctx.fillStyle = "#c9406b";
        ctx.fillText(g.tut.hint, W / 2, top + 68);
      }
    } else {
      let bossMsg;
      if (g.bosses.length) bossMsg = "⚔️ " + g.bosses[g.bosses.length - 1].def.name + "！";
      else if (g.bossIndex < BOSSES.length) bossMsg = "第 " + (g.bossIndex + 1) + " 个 boss 还有 " + Math.max(0, Math.ceil((g.bossIndex + 1) * BOSS_GAP - g.t)) + " 秒";
      else bossMsg = "";
      ctx.fillText(mins + ":" + String(secs).padStart(2, "0") + "　" + bossMsg, W / 2, top + 36);
    }

    // 击杀数与金币（右上角按钮下方）
    ctx.textAlign = "right";
    ctx.fillStyle = "#8a6a72";
    ctx.fillText("消灭 " + g.kills, W - 14, top + 52);
    if (g.mode === "normal") {
      ctx.fillStyle = "#b8860b";
      ctx.fillText("🪙 " + g.coins, W - 14, top + 72);
    }

    // Boss 血条
    let by = top + 58;
    for (const b of g.bosses) {
      const bw = Math.min(W - 60, 320);
      const bxx = (W - bw) / 2;
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(bxx, by, bw, 12);
      ctx.fillStyle = "#c0392b";
      ctx.fillRect(bxx, by, (bw * Math.max(b.hp, 0)) / b.maxHp, 12);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.def.name, W / 2, by + 1);
      by += 18;
    }

    // 已拥有的武器/宝物（左下角）
    ctx.textAlign = "left";
    ctx.font = "16px serif";
    let ix = 12;
    const iy = H - 30;
    for (const key of Object.keys(g.weapons)) {
      const w = g.weapons[key];
      const label = WEAPONS[key].icon + (w.evolved ? "MAX" : w.lv);
      ctx.fillText(label, ix, iy);
      ix += ctx.measureText(label).width + 10;
    }
    ctx.fillStyle = "#8a6a72";
    for (const key of Object.keys(g.passives)) {
      const label = PASSIVES[key].icon + g.passives[key];
      ctx.fillText(label, ix, iy);
      ix += ctx.measureText(label).width + 10;
    }
    for (const key of Object.keys(g.relics)) {
      const label = RELICS[key].icon;
      ctx.fillText(label, ix, iy);
      ix += ctx.measureText(label).width + 8;
    }

    // 大字横幅
    if (g.banner) {
      const alpha = Math.min(g.banner.t / 0.4, 1) * 0.85;
      ctx.fillStyle = "rgba(200,40,80," + alpha * 0.85 + ")";
      ctx.fillRect(0, H / 2 - 42, W, 84);
      ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
      ctx.font = "bold 24px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(g.banner.text, W / 2, H / 2);
      ctx.textBaseline = "top";
    }
  }

  // ---------- 主循环 ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (state === "playing") {
      update(game, dt);
      draw(game);
    } else if (state === "levelup" || state === "end" || state === "paused" || state === "shop") {
      draw(game);
    } else {
      drawBackground();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- 界面切换 ----------
  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const pauseBtn = document.getElementById("pauseBtn");
  const muteBtn = document.getElementById("muteBtn");

  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  let nextRunMode = "normal";

  function tutorialDone() {
    try { return !!localStorage.getItem("toothTutorialDone"); } catch (e) { return true; }
  }

  // ---------- 出发装备选择（正式关开局前） ----------
  const pickScreen = document.getElementById("pickScreen");
  const pickWeaponsEl = document.getElementById("pickWeapons");
  const pickRelicsEl = document.getElementById("pickRelics");
  let pickW = "floss", pickR = "fluor"; // 牙线是推荐初始武器

  function renderPick() {
    pickWeaponsEl.innerHTML = "";
    for (const key of Object.keys(WEAPONS)) {
      const w = WEAPONS[key];
      const div = document.createElement("div");
      div.className = "pick" + (key === pickW ? " sel" : "");
      div.innerHTML =
        '<div class="icon">' + w.icon + '</div><div class="name">' + w.name + "</div>" +
        (key === "floss" ? '<div class="badge">推荐</div>' : "");
      div.addEventListener("click", () => { pickW = key; sfx.pick(); renderPick(); });
      pickWeaponsEl.appendChild(div);
    }
    pickRelicsEl.innerHTML = "";
    for (const key of Object.keys(RELICS)) {
      const r = RELICS[key];
      const div = document.createElement("div");
      div.className = "pick" + (key === pickR ? " sel" : "");
      div.innerHTML = '<div class="icon">' + r.icon + '</div><div class="name">' + r.name + "</div>";
      div.addEventListener("click", () => { pickR = key; sfx.pick(); renderPick(); });
      pickRelicsEl.appendChild(div);
    }
  }

  function showPick() {
    initAudio();
    state = "menu";
    startScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    renderPick();
    pickScreen.classList.remove("hidden");
  }
  document.getElementById("pickGoBtn").addEventListener("click", () => beginRun("normal", pickW, pickR));

  function beginRun(mode, wKey, rKey) {
    initAudio();
    game = newGame(mode);
    if (mode === "normal" && wKey) {
      game.weapons = {};
      game.weapons[wKey] = { lv: 1, evolved: false };
      if (rKey) {
        game.relics[rKey] = true;
        if (rKey === "checkup") {
          game.player.maxHp += 2;
          game.player.hp = game.player.maxHp;
        }
      }
    }
    state = "playing";
    last = performance.now();
    startScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    shopScreen.classList.add("hidden");
    levelUpScreen.classList.add("hidden");
    pickScreen.classList.add("hidden");
    pauseBtn.classList.remove("hidden");
    if (game.mode === "tutorial") banner(game, "第 1 关：跟着提示做就好！", 2.2);
  }

  function startGame(mode) {
    if (mode === "tutorial") beginRun("tutorial");
    else showPick();
  }
  // 第一次玩自动进教学关（第 1 关），之后直接进正式冒险
  document.getElementById("startBtn").addEventListener("click", () => startGame(tutorialDone() ? "normal" : "tutorial"));
  document.getElementById("retryBtn").addEventListener("click", () => startGame(nextRunMode));
  document.getElementById("tutBtn").addEventListener("click", () => startGame("tutorial"));

  function pauseGame() {
    if (state !== "playing") return;
    state = "paused";
    pauseScreen.classList.remove("hidden");
  }
  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    pauseScreen.classList.add("hidden");
    last = performance.now();
  }
  pauseBtn.addEventListener("click", (e) => { e.stopPropagation(); pauseGame(); });
  document.getElementById("resumeBtn").addEventListener("click", resumeGame);
  document.getElementById("restartBtn").addEventListener("click", startGame);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
    last = performance.now();
  });

  // ---------- 测试参数：?autostart=1 直接开局；&t=秒数 快进（仅测试用） ----------
  const params = new URLSearchParams(location.search);
  if (params.get("quiz")) {
    // ?quiz=1 打开答题界面（占位视频）；?quiz=q 直接跳到题目；&qa=right/wrong 自动作答（截图用）
    openQuiz("一件免费遗物", () => {});
    if (params.get("quiz") === "q") showQuizQuestion();
    const qa = params.get("qa");
    if (qa) setTimeout(() => {
      const a = parseInt(quizOptsEl.dataset.a);
      const btns = quizOptsEl.querySelectorAll(".quizOpt");
      btns[qa === "right" ? a : (a + 1) % btns.length].click();
    }, 500);
  } else if (params.get("pick")) {
    showPick();
  } else if (params.get("tutorial")) {
    startGame("tutorial");
    if (params.get("step")) {
      game.tut.step = parseInt(params.get("step"));
      if (game.tut.step >= 1) {
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          spawnEnemy(game, "germ", { x: game.player.x + Math.cos(a) * 240, y: game.player.y + Math.sin(a) * 240 });
        }
      }
    }
  } else if (params.get("autostart")) {
    beginRun("normal", "brush", null); // 测试直开，跳过选装备
    const skipTo = parseFloat(params.get("t"));
    if (skipTo > 0) {
      game.t = skipTo;
      const n = Math.min(Math.floor(skipTo / BOSS_GAP), 10);
      game.bossIndex = n;
      game.level = 2 + n * 3;
      game.weapons.brush.lv = Math.min(1 + n, 5);
      if (n >= 2) game.weapons.rinse = { lv: Math.min(n - 1, 5), evolved: false };
      if (n >= 3) game.weapons.floss = { lv: Math.min(n - 2, 5), evolved: false };
      if (n >= 4) game.weapons.jet = { lv: Math.min(n - 3, 5), evolved: false };
      if (n >= 5) game.passives.book = Math.min(n - 4, 5);
      if (n >= 6) game.passives.shoes = Math.min(n - 5, 5);
      for (let i = 0; i < 8; i++) spawnRandomEnemy(game);
      if (params.get("boss")) { game.bossIndex = Math.min(parseInt(params.get("boss")) - 1, 9); spawnBoss(game); }
      if (params.get("evolve")) {
        game.weapons.brush.lv = 5;
        game.passives.book = 1;
        game.drops.push({ x: game.player.x + 20, y: game.player.y, type: "chest" });
      }
      if (params.get("coins")) game.coins = parseInt(params.get("coins"));
      if (params.get("gems")) {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 160;
          game.gems.push({ x: game.player.x + Math.cos(a) * d, y: game.player.y + Math.sin(a) * d, v: i % 4 === 0 ? 3 : 1, t: Math.random() * 3 });
        }
      }
      if (params.get("shooters")) {
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          spawnEnemy(game, "cola", { x: game.player.x + Math.cos(a) * 250, y: game.player.y + Math.sin(a) * 250 });
          game.enemies[game.enemies.length - 1].shootT = 0.05;
        }
      }
      if (params.get("shop")) openShop(game);
      if (params.get("gum")) {
        game.weapons.gum = { lv: parseInt(params.get("gum")) || 3, evolved: params.get("gum") === "evo" };
        for (let i = 0; i < 6; i++) {
          game.bubbles.push({ x: game.player.x - 60 - i * 30, y: game.player.y + (i % 2) * 40 - 20, r: 50, life: 6, maxLife: 6, dps: 0, id: Math.random() });
        }
      }
    }
  }
})();
