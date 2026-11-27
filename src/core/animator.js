/* =====================================================================
 * WAR MASTER · 逐帧动画管理器（封装 Phaser 内置 Anims 系统）
 * ---------------------------------------------------------------------
 * 所有角色动画由 tools/art 烘焙的独立 PNG 序列 + Phaser anims 播放实现；
 * 不使用两张静态图切换（红线 4），无骨骼/分层部件（红线 5）。
 * 触发式动作（shoot/hit/death/...）完整播放后自动切回基础循环。
 * ===================================================================== */
import { ROLE_ACTIONS, ANIM } from 'config/game.config.js';

export function buildAnims(scene) {
  const keys = new Set();
  for (const role of Object.keys(ROLE_ACTIONS)) {
    for (const [action, n] of Object.entries(ROLE_ACTIONS[role])) {
      const key = role + '_' + action;
      if (scene.anims.exists(key)) continue;
      const frames = [];
      for (let i = 1; i <= n; i++) frames.push({ key: `${role}_${action}_${String(i).padStart(2, '0')}.png` });
      scene.anims.create({
        key,
        frames,
        frameRate: ANIM.fps[action] || ANIM.defaultFps,
        repeat: ANIM.loop[action] ? -1 : 0
      });
      keys.add(key);
    }
  }
  return keys;
}

export class Animator {
  constructor(scene, sprite, role) {
    this.scene = scene;
    this.sprite = sprite;
    this.role = role;
    this.base = (role.indexOf('tank') >= 0) ? 'move' : (role.indexOf('heli') >= 0 ? 'fly' : 'idle');
    this.current = this.base;
    this.dead = false;
    this.busy = false;
    this._pending = null; // 当前一次性动画完整 key，用于精确监听完成
  }
  _has(action) { return this.scene.anims.exists(this.role + '_' + action); }
  _full(action) { return this.role + '_' + action; }

  play(action, opts = {}) {
    if (this.dead && action !== 'death') return;
    if (!this._has(action)) return;
    const full = this._full(action);
    if (this.current === action && !opts.force && ANIM.loop[action]) return;
    const isLoop = !!ANIM.loop[action];
    this.busy = !isLoop;
    this.current = action;
    if (!isLoop && this._pending) { this.sprite.off('animationcomplete-' + this._pending); this._pending = null; }
    this.sprite.play(full, true);
    if (!isLoop) {
      this._pending = full;
      this.sprite.once('animationcomplete-' + full, () => {
        if (this._pending !== full) return;
        this._pending = null;
        if (action === 'death') { this.dead = true; return; }
        this.busy = false;
        this.current = this.base;
        if (this._has(this.base)) this.sprite.play(this._full(this.base), true);
      });
    }
  }

  setBase(action) {
    if (this.busy || this.dead) return;
    if (this.current === action) return;
    if (!this._has(action)) return;
    this.sprite.play(this._full(action), true);
    this.current = action;
  }

  destroy() { this.dead = true; if (this._pending) { this.sprite.off('animationcomplete-' + this._pending); this._pending = null; } }
}
export default Animator;
