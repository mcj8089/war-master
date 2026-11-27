/* 资产清单：把烘焙出的 PNG / 音频登记进 Phaser 加载队列 */
import { ROLE_ACTIONS, ASSETS } from 'config/game.config.js';

const SCENE_THEMES = ['war_dawn', 'war_dusk', 'war_night'];
const SCENE_LAYERS = ['sky', 'far', 'mid', 'near'];
const SCENES = [];
SCENE_THEMES.forEach(t => SCENE_LAYERS.forEach(l => SCENES.push(`${t}_${l}`)));
const SCENE_OBJS = ['platform_main', 'platform_small', 'platform_high', 'obstacle_rock', 'obstacle_crate', 'obstacle_sandbag', 'obstacle_wreck', 'decor_flag_player', 'decor_flag_enemy', 'decor_medal', 'decor_smoke'];
const UI = ['ui_btn_primary', 'ui_btn_secondary', 'ui_btn_ad', 'ui_btn_share', 'ui_hp_bar', 'ui_base_bar', 'ui_rank_chip', 'ui_coin_silver', 'ui_coin_gold', 'ui_icon_rifle', 'ui_icon_lmg', 'ui_icon_sniper', 'ui_icon_tank', 'ui_icon_heli', 'ui_icon_nuke', 'ui_panel_main', 'ui_panel_shop', 'ui_panel_pause', 'ui_panel_result', 'ui_popup_reward', 'ui_share_panel', 'ui_loading_logo'];
const FX = ['fx_hit_spark', 'fx_muzzle', 'fx_explosion', 'fx_particle_dust', 'fx_particle_smoke', 'fx_particle_spark', 'fx_flash', 'fx_death_poof', 'fx_flag_capture', 'fx_heal', 'fx_skill_airstrike'];
const AUDIO = ['shoot', 'heavy_shoot', 'sniper_shoot', 'tank_fire', 'heli_fire', 'explosion', 'big_explosion', 'bullet_fly', 'ui_click', 'ui_upgrade', 'lose', 'hit', 'win'];

export function loadAssets(scene, onProgress) {
  for (const role of Object.keys(ROLE_ACTIONS)) {
    for (const [action, n] of Object.entries(ROLE_ACTIONS[role])) {
      for (let i = 1; i <= n; i++) {
        const name = `${role}_${action}_${String(i).padStart(2, '0')}.png`;
        scene.load.image(name, ASSETS.frames + name);
      }
    }
  }
  SCENES.forEach(l => scene.load.image(`bg_${l}`, ASSETS.scenes + `${l}.png`));
  SCENE_OBJS.forEach(n => scene.load.image(n, ASSETS.scenes + n + '.png'));
  UI.forEach(n => scene.load.image(n, ASSETS.ui + n + '.png'));
  FX.forEach(n => scene.load.image(n, ASSETS.fx + n + '.png'));
  AUDIO.forEach(n => scene.load.audio(n, ASSETS.audio + n + '.wav'));
  if (onProgress) scene.load.on('progress', p => onProgress(p));
}
export { SCENES, SCENE_OBJS, UI, FX, AUDIO };
