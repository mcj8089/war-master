/* =====================================================================
 * WAR MASTER · 全局配置（资产路径 / 动画 / SDK / 玩法平衡）
 * ---------------------------------------------------------------------
 * 所有路径相对 index.html 所在目录；动画帧由 tools/art 烘焙为独立 PNG。
 * ===================================================================== */
export const ASSETS = {
  frames: 'assets/images/frames/',
  scenes: 'assets/images/scenes/',
  ui:     'assets/images/ui/',
  fx:     'assets/images/fx/',
  audio:  'assets/audio/'
};

/* 角色 → 阵营 / 武器 / 画布 / 脚底基准（烘焙与运行时必须一致） */
export const ART_META = {
  recruit:  { faction: 'player', weapon: 'rifle',  w: 256, h: 256, foot: 232 },
  heavy:    { faction: 'player', weapon: 'lmg',    w: 256, h: 256, foot: 232 },
  sniper:   { faction: 'player', weapon: 'sniper', w: 256, h: 256, foot: 232 },
  tank:     { faction: 'player', weapon: 'tank',   w: 512, h: 320, foot: 288 },
  heli:     { faction: 'player', weapon: 'heli',   w: 448, h: 288, foot: 270 },
  e_grunt:  { faction: 'enemy',  weapon: 'rifle',  w: 256, h: 256, foot: 232 },
  e_heavy:  { faction: 'enemy',  weapon: 'lmg',    w: 256, h: 256, foot: 232 },
  e_sniper: { faction: 'enemy',  weapon: 'sniper', w: 256, h: 256, foot: 232 },
  e_tank:   { faction: 'enemy',  weapon: 'tank',   w: 512, h: 320, foot: 288 },
  e_heli:   { faction: 'enemy',  weapon: 'heli',   w: 448, h: 288, foot: 270 },
  e_boss:   { faction: 'enemy',  weapon: 'staff',  w: 320, h: 320, foot: 296 }
};

/* 每个角色的逐帧动作表（烘焙与运行时 Anims 共用，必须一致） */
export const ROLE_ACTIONS = {
  recruit:  { idle: 8,  run: 12, shoot: 10, hit: 6,  death: 14 },
  heavy:    { idle: 8,  run: 12, shoot: 12, hit: 6,  death: 14 },
  sniper:   { idle: 8,  run: 12, aim: 8, shoot: 10, hit: 6, death: 14 },
  e_grunt:  { idle: 8,  run: 12, shoot: 10, hit: 6,  death: 14 },
  e_heavy:  { idle: 8,  run: 12, shoot: 12, hit: 6,  death: 14 },
  e_sniper: { idle: 8,  run: 12, aim: 8, shoot: 10, hit: 6, death: 14 },
  e_boss:   { idle: 10, attack: 12, special: 14, hit: 6, death: 18 },
  tank:     { move: 10, fire: 8, hit: 6,  destroy: 16 },
  e_tank:   { move: 10, fire: 8, hit: 6,  destroy: 16 },
  heli:     { fly: 8,   fire: 8, hit: 6,  crash: 16 },
  e_heli:   { fly: 8,   fire: 8, hit: 6,  crash: 16 }
};

export const ANIM = {
  defaultFps: 12,
  fadeMs: 120,
  loop:    { idle: true, run: true, aim: true, move: true, fly: true },
  oneShot: { shoot: true, hit: true, death: true, fire: true, destroy: true, crash: true, attack: true, special: true },
  fps: {
    idle: 10, run: 14, aim: 10, shoot: 22, hit: 16, death: 16,
    move: 12, fire: 18, destroy: 20, crash: 18, fly: 14, attack: 16, special: 14
  }
};

export const SDK_CONFIG = {
  onlineUrl: 'https://pipygames.com/sdk/pipysdk.min.js',
  appId: 'war-master',
  appName: 'War Master',
  version: '1.0.0',
  storageKey: 'war_master_save_v1'
};

/* 玩法平衡 */
export const GAME = {
  worldWidth: 2400,
  worldHeight: 720,
  groundY: 600,            // 单位脚底所在 y（世界坐标）
  playerBaseX: 140,
  enemyBaseX: 2260,
  flagX: 2230,             // 敌旗 x：占领条件见下方 flag 系列字段
  flagZoneRadius: 380,     // 敌旗守备区半径：区内仍有活敌时无法占领（禁止绕过敌人直接胜利）
  flagCaptureRadius: 96,   // 玩家单位进入该距离才开始占领
  flagCaptureMs: 2200,     // 清空守军后需连续占领的时长（毫秒）
  skillCharges: { airstrike: 2, reinforce: 2, nuke: 1 },  // 每场战斗的技能次数上限（不再无限循环秒杀）
  skillRadius: { airstrike: 300, nuke: 380 },             // 技能作用半径：只覆盖局部战场，禁止全屏清场
  skillDamage: { airstrike: 70, nuke: 300 },              // 技能伤害：空袭只能打残，核弹全场仅一枚
  commanderSpeed: 4.2,
  auraRadius: 150,         // 指挥官保护范围半径（减伤）
  auraDamageReduce: 0.45,  // 范围内受到伤害降低
  startCoins: 120,
  coinPerKill: 12,
  medalPerWin: 1,
  ranks: [                 // 军衔解锁（rank 从 1 起）
    { rank: 1, nameKey: 'rank_recruit',    unlock: 'recruit' },
    { rank: 2, nameKey: 'rank_soldier',    unlock: 'heavy' },
    { rank: 3, nameKey: 'rank_sergeant',   unlock: 'sniper' },
    { rank: 4, nameKey: 'rank_captain',    unlock: 'tank' },
    { rank: 5, nameKey: 'rank_general',    unlock: 'heli' }
  ],
  units: {                 // 兵种：造价(银币) / 血量 / 伤害 / 射程 / 射速(ms) / 移速
    recruit: { cost: 30,  hp: 100, dmg: 14, range: 240, rate: 700,  speed: 1.6, kind: 'infantry' },
    heavy:   { cost: 55,  hp: 200, dmg: 10, range: 200, rate: 220,  speed: 1.2, kind: 'infantry' },
    sniper:  { cost: 45,  hp: 80,  dmg: 60, range: 520, rate: 1500, speed: 1.5, kind: 'infantry' },
    tank:    { cost: 140, hp: 600, dmg: 45, range: 360, rate: 1200, speed: 1.0, kind: 'vehicle' },
    heli:    { cost: 160, hp: 420, dmg: 30, range: 300, rate: 500,  speed: 1.8, kind: 'air' }
  },
  enemyUnits: {            // 敌方属性（同类略强于玩家以制造压力）
    e_grunt:  { hp: 90,  dmg: 12, range: 230, rate: 800,  speed: 1.5 },
    e_heavy:  { hp: 220, dmg: 9,  range: 190, rate: 240,  speed: 1.1 },
    e_sniper: { hp: 75,  dmg: 55, range: 500, rate: 1600, speed: 1.4 },
    e_tank:   { hp: 650, dmg: 42, range: 350, rate: 1300, speed: 0.95 },
    e_heli:   { hp: 440, dmg: 28, range: 300, rate: 520,  speed: 1.7 },
    e_boss:   { hp: 4000,dmg: 80, range: 420, rate: 900,  speed: 0.8 }
  },
  projectileSpeed: 0.8
};

export default { ASSETS, ART_META, ROLE_ACTIONS, ANIM, SDK_CONFIG, GAME };
