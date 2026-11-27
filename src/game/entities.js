/* =====================================================================
 * WAR MASTER · 战斗实体（单位 / 指挥官 / 子弹 / 旗帜）
 * ---------------------------------------------------------------------
 * 每个实体 = Phaser Sprite + Animator(逐帧) + 战斗属性。
 * 移动与 AI 由 Battle 统一调度（见 game.js），实体只持有状态与表现。
 * 全部使用烘焙 PNG 序列播放，禁止骨骼/分层/两图切换（红线 4/5/6）。
 * ===================================================================== */
import { ART_META, GAME } from 'config/game.config.js';
import { Animator } from 'src/core/animator.js';
import { Audio } from 'src/core/audio.js';

/* 显示缩放：把烘焙画布尺寸缩到游戏内的合理高度 */
const DISPLAY_H = {
  recruit: 70, heavy: 74, sniper: 72, tank: 120, heli: 104, e_boss: 140
};
function displayScale(role) {
  const h = DISPLAY_H[role] || 70;
  return h / (ART_META[role] ? ART_META[role].h : 256);
}

export class Unit {
  constructor(scene, opts) {
    this.scene = scene;
    this.side = opts.side;                 // 'player' | 'enemy'
    this.role = opts.role;
    this.kind = opts.kind || 'infantry';   // infantry | vehicle | air
    this.x = opts.x; this.y = opts.y;
    this.maxHp = opts.hp; this.hp = opts.hp;
    this.dmg = opts.dmg; this.range = opts.range;
    this.rate = opts.rate; this.speed = opts.speed;
    this.dead = false; this.removed = false;
    this.facing = this.side === 'player' ? 1 : -1;
    this.lastFire = -99999;
    this.target = null; this.state = 'march';
    this.airY = opts.airY || 0; this.bob = Math.random() * Math.PI * 2;

    const meta = ART_META[this.role];
    const scale = displayScale(this.role);
    this.sprite = scene.add.sprite(this.x, this.y, `${this.role}_idle_01.png`);
    this.sprite.setScale(scale);
    if (meta) this.sprite.setOrigin(0.5, meta.foot / meta.h);
    this.sprite.setDepth(this.y);
    this.anim = new Animator(scene, this.sprite, this.role);
    this.anim.play('idle');
  }

  get alive() { return !this.dead && !this.removed; }

  faceTo(x) {
    const dir = x >= this.x ? 1 : -1;
    if (dir === this.facing) return;
    this.facing = dir;
    this.sprite.setFlipX(this.side === 'player' ? (dir < 0) : (dir > 0));
  }

  setBaseAnim(action) { this.anim.setBase(action); }
  playAnim(action, force) { this.anim.play(action, { force: !!force }); }

  /* 受击：返回实际扣血（已被指挥官光环减免） */
  takeDamage(raw, protectedByAura) {
    if (this.dead) return 0;
    let dmg = raw;
    if (protectedByAura) dmg *= (1 - GAME.auraDamageReduce);
    dmg = Math.max(1, Math.round(dmg));
    this.hp -= dmg;
    this.playAnim('hit', true);
    if (this.hp <= 0) { this.hp = 0; this.die(); }
    return dmg;
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.target = null;
    // 兵种对应的死亡动作：车辆=destroy，空中=crash，步兵/BOSS=death
    const dact = this.kind === 'vehicle' ? 'destroy' : (this.kind === 'air' ? 'crash' : 'death');
    this.anim.play(dact);
  }

  /* 真正从场景移除（死亡动画播完后由 Battle 调用） */
  destroy() {
    this.removed = true;
    this.anim.destroy();
    if (this.sprite && this.sprite.scene) this.sprite.destroy();
  }
}

export class Commander extends Unit {
  constructor(scene, x, y) {
    const u = GAME.units.recruit;
    super(scene, {
      side: 'player', role: 'recruit', kind: 'infantry',
      x, y, hp: 320, dmg: u.dmg, range: u.range + 30, rate: u.rate, speed: GAME.commanderSpeed
    });
    this.isCommander = true;
    this.targetX = x;            // 键盘/拖拽设定的目标点
    this.invulnUntil = 0;
  }
  takeDamage(raw, protectedByAura) {
    if (this.scene.time.now < this.invulnUntil) return 0;
    const d = super.takeDamage(raw, protectedByAura);
    if (this.dead) this.scene.events.emit('commander-died');
    return d;
  }
}

export class Bullet {
  constructor(scene, x, y, tx, ty, side, onHit) {
    this.scene = scene; this.side = side; this.onHit = onHit;
    this.x = x; this.y = y;
    const ang = Math.atan2(ty - y, tx - x);
    const sp = GAME.projectileSpeed;
    this.vx = Math.cos(ang) * sp; this.vy = Math.sin(ang) * sp;
    this.dead = false;
    this.sprite = scene.add.image(x, y, 'fx_bullet');
    this.sprite.setTint(side === 'player' ? 0xffe08a : 0xff6b5b);
    this.sprite.setDepth(900);
    this.sprite.setScale(1.1);
    this.tx = tx; this.ty = ty;
  }
  update(dt) {
    if (this.dead) return;
    const dx = this.tx - this.x, dy = this.ty - this.y;
    const dist = Math.hypot(dx, dy);
    const travel = Math.hypot(this.vx, this.vy) * dt; // 本帧可飞行距离
    if (dist <= travel || dist < 8) { this.dead = true; if (this.onHit) this.onHit(); return; }
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.sprite.setPosition(this.x, this.y);
  }
  destroy() { this.dead = true; if (this.sprite && this.sprite.scene) this.sprite.destroy(); }
}

/* 玩家单位工厂：依据兵种配置生成 Unit */
export function makePlayerUnit(scene, role, x, y) {
  const u = GAME.units[role];
  const isAir = u.kind === 'air';
  const yy = isAir ? GROUND_AIR_Y : y;
  return new Unit(scene, {
    side: 'player', role, kind: u.kind,
    x, y: yy, hp: u.hp, dmg: u.dmg, range: u.range, rate: u.rate, speed: u.speed
  });
}
export function makeEnemyUnit(scene, role, x, y, stat) {
  const isAir = stat.kind === 'air';
  const yy = isAir ? GROUND_AIR_Y : y;
  return new Unit(scene, {
    side: 'enemy', role, kind: stat.kind,
    x, y: yy, hp: stat.hp, dmg: stat.dmg, range: stat.range, rate: stat.rate, speed: stat.speed
  });
}

export const GROUND_Y = 470;
export const GROUND_AIR_Y = 360; // 直升机飞行高度（脚底基准）
