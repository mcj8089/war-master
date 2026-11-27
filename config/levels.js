/* =====================================================================
 * WAR MASTER · 关卡配置（24 关递进）
 * ---------------------------------------------------------------------
 * 每关：预算部署点(budget)、敌军波次(enemies)、奖牌奖励、过场文案。
 * 玩家军衔随胜利提升，逐级解锁更强兵种（见 game.config GAME.ranks）。
 * 胜利条件：任意玩家单位触达敌方旗帜(flagX)；失败：基地被破或指挥官阵亡。
 * ===================================================================== */
function lvl(n, budget, enemies, introKey, medal) {
  return { n, budget, enemies, introKey, medal: medal || 1 };
}

export const LEVELS = [
  lvl(1,  90,  [{ type: 'e_grunt', count: 3 }], 'lv1_intro'),
  lvl(2,  110, [{ type: 'e_grunt', count: 5 }], 'lv2_intro'),
  lvl(3,  130, [{ type: 'e_grunt', count: 7 }], 'lv3_intro'),
  lvl(4,  150, [{ type: 'e_grunt', count: 9 }], 'lv4_intro'),
  lvl(5,  170, [{ type: 'e_grunt', count: 6 }, { type: 'e_heavy', count: 1 }], 'lv5_intro'),
  lvl(6,  190, [{ type: 'e_grunt', count: 7 }, { type: 'e_heavy', count: 2 }], 'lv6_intro'),
  lvl(7,  210, [{ type: 'e_grunt', count: 8 }, { type: 'e_heavy', count: 3 }], 'lv7_intro'),
  lvl(8,  230, [{ type: 'e_grunt', count: 9 }, { type: 'e_heavy', count: 3 }, { type: 'e_sniper', count: 1 }], 'lv8_intro'),
  lvl(9,  250, [{ type: 'e_grunt', count: 8 }, { type: 'e_heavy', count: 3 }, { type: 'e_sniper', count: 2 }], 'lv9_intro'),
  lvl(10, 280, [{ type: 'e_grunt', count: 10 },{ type: 'e_heavy', count: 4 }, { type: 'e_sniper', count: 2 }], 'lv10_intro'),
  lvl(11, 300, [{ type: 'e_grunt', count: 8 }, { type: 'e_heavy', count: 4 }, { type: 'e_sniper', count: 3 }, { type: 'e_tank', count: 1 }], 'lv11_intro'),
  lvl(12, 330, [{ type: 'e_grunt', count: 10 },{ type: 'e_heavy', count: 5 }, { type: 'e_sniper', count: 3 }, { type: 'e_tank', count: 1 }], 'lv12_intro'),
  lvl(13, 360, [{ type: 'e_grunt', count: 10 },{ type: 'e_heavy', count: 5 }, { type: 'e_sniper', count: 4 }, { type: 'e_tank', count: 2 }], 'lv13_intro'),
  lvl(14, 390, [{ type: 'e_grunt', count: 12 },{ type: 'e_heavy', count: 6 }, { type: 'e_sniper', count: 4 }, { type: 'e_tank', count: 2 }], 'lv14_intro'),
  lvl(15, 420, [{ type: 'e_grunt', count: 12 },{ type: 'e_heavy', count: 6 }, { type: 'e_sniper', count: 5 }, { type: 'e_tank', count: 3 }], 'lv15_intro'),
  lvl(16, 460, [{ type: 'e_grunt', count: 12 },{ type: 'e_heavy', count: 7 }, { type: 'e_sniper', count: 5 }, { type: 'e_tank', count: 2 }, { type: 'e_heli', count: 1 }], 'lv16_intro'),
  lvl(17, 500, [{ type: 'e_grunt', count: 14 },{ type: 'e_heavy', count: 7 }, { type: 'e_sniper', count: 6 }, { type: 'e_tank', count: 3 }, { type: 'e_heli', count: 1 }], 'lv17_intro'),
  lvl(18, 540, [{ type: 'e_grunt', count: 14 },{ type: 'e_heavy', count: 8 }, { type: 'e_sniper', count: 6 }, { type: 'e_tank', count: 3 }, { type: 'e_heli', count: 2 }], 'lv18_intro'),
  lvl(19, 590, [{ type: 'e_grunt', count: 16 },{ type: 'e_heavy', count: 8 }, { type: 'e_sniper', count: 7 }, { type: 'e_tank', count: 4 }, { type: 'e_heli', count: 2 }], 'lv19_intro'),
  lvl(20, 640, [{ type: 'e_grunt', count: 16 },{ type: 'e_heavy', count: 9 }, { type: 'e_sniper', count: 7 }, { type: 'e_tank', count: 4 }, { type: 'e_heli', count: 3 }], 'lv20_intro'),
  lvl(21, 700, [{ type: 'e_grunt', count: 18 },{ type: 'e_heavy', count: 10},{ type: 'e_sniper', count: 8 }, { type: 'e_tank', count: 5 }, { type: 'e_heli', count: 3 }], 'lv21_intro'),
  lvl(22, 760, [{ type: 'e_grunt', count: 18 },{ type: 'e_heavy', count: 11},{ type: 'e_sniper', count: 9 }, { type: 'e_tank', count: 5 }, { type: 'e_heli', count: 4 }], 'lv22_intro'),
  lvl(23, 820, [{ type: 'e_grunt', count: 20 },{ type: 'e_heavy', count: 12},{ type: 'e_sniper', count: 10}, { type: 'e_tank', count: 6 }, { type: 'e_heli', count: 4 }], 'lv23_intro'),
  lvl(24, 900, [{ type: 'e_grunt', count: 14 },{ type: 'e_heavy', count: 8 }, { type: 'e_sniper', count: 6 }, { type: 'e_tank', count: 3 }, { type: 'e_heli', count: 2 }, { type: 'e_boss', count: 1 }], 'lv24_intro', 5)
];

export default LEVELS;
