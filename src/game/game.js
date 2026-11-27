/* =====================================================================
 * WAR MASTER · 战斗主逻辑（Battle）
 * ---------------------------------------------------------------------
 * 负责：部署经济、单位推进/自动交火、指挥官走位+光环、胜负判定、
 * 军衔解锁、战术技能（Q/W/E）、24 关递进。所有表现走烘焙 PNG 序列。
 * ===================================================================== */
import { GAME, ART_META } from 'config/game.config.js';
import { LEVELS } from 'config/levels.js';
import { SDK } from 'src/core/sdk.js';
import { Audio } from 'src/core/audio.js';
import { t } from 'src/core/i18n.js';
import { Commander, Unit, Bullet, makePlayerUnit, makeEnemyUnit, GROUND_Y, GROUND_AIR_Y } from 'src/game/entities.js';

const VIEW_W = 960, VIEW_H = 540;
const WORLD_W = GAME.worldWidth;          // 2400
const FLAG_X = GAME.flagX;                // 2230
const PLAYER_BASE_X = GAME.playerBaseX;   // 140
const ENEMY_BASE_X = GAME.enemyBaseX;    // 2260
const BASE_MAX = 100;

const RANK_THRESHOLDS = [0, 3, 8, 16, 28]; // 累计奖牌 → 军衔 1..5
const SKILLS = {
  airstrike: { key: 'Q', cd: 18000, label: 'skill_airstrike' },
  reinforce: { key: 'W', cd: 14000, label: 'skill_reinforce' },
  nuke:      { key: 'E', cd: 38000, label: 'skill_nuke' }
};

const ENEMY_KIND = {
  e_grunt: 'infantry', e_heavy: 'infantry', e_sniper: 'infantry',
  e_tank: 'vehicle', e_heli: 'air', e_boss: 'boss'
};
const ELITE = { e_heavy: 1, e_sniper: 1, e_tank: 1, e_heli: 1, e_boss: 5 };
const FIRE_SOUND = {
  recruit: 'shoot', heavy: 'heavy_shoot', sniper: 'sniper_shoot',
  tank: 'tank_fire', heli: 'heli_fire', e_boss: 'big_explosion'
};

export class Battle {
  constructor(scene, ui, opts = {}) {
    this.scene = scene;
    this.ui = ui;
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, opts.level || 0));
    this.phase = 'play';
    this.coins = GAME.startCoins;
    this.medals = opts.medals || 0;
    this.rank = this._rankFromMedals(this.medals);
    this.unlocked = this._unlockedFromRank(this.rank);
    this.baseHp = BASE_MAX;
    this.units = [];
    this.bullets = [];
    this.skillReady = {}; for (const k in SKILLS) this.skillReady[k] = 0;
    // 技能次数：每场战斗有限，用完只能靠广告补充；避免 Q/E 无限清屏直接通关
    this.skillCharges = { ...GAME.skillCharges };
    // 敌旗占领状态（守军未清时只显示红色进度条，不计时）
    this.captureT = 0;
    this._flagCapturers = 0;
    this._flagBlocked = false;
    this._lastFlagToast = -9999;
    this._dt = 0;
    this.elapsed = 0;
    this.onWin = opts.onWin || (() => {});
    this.onLose = opts.onLose || (() => {});
    this.theme = this._themeForLevel(this.levelIndex);
    this._drift = Math.random() * 1000;
  }

  _themeForLevel(i) {
    if (i < 8) return 'war_dawn';
    if (i < 16) return 'war_dusk';
    return 'war_night';
  }
  _rankFromMedals(m) {
    let r = 1;
    for (let i = 0; i < RANK_THRESHOLDS.length; i++) if (m >= RANK_THRESHOLDS[i]) r = i + 1;
    return r;
  }
  _unlockedFromRank(r) {
    const set = new Set(['recruit']);
    for (let i = 0; i < r && i < GAME.ranks.length; i++) set.add(GAME.ranks[i].unlock);
    return set;
  }

  create() {
    const s = this.scene;
    this._ensureBulletTexture();
    // 背景视差层
    const bg = (key, sf, y, dh) => {
      const img = s.add.image(VIEW_W / 2, y, `bg_${key}`);
      img.setScrollFactor(sf, 1).setDepth(-100);
      img.setDisplaySize(VIEW_W * (sf === 0 ? 1 : 2.2), dh);
      return img;
    };
    bg(`${this.theme}_sky`, 0, VIEW_H / 2, VIEW_H);
    bg(`${this.theme}_far`, 0.12, VIEW_H - 150, 360);
    bg(`${this.theme}_mid`, 0.32, VIEW_H - 70, 320);
    bg(`${this.theme}_near`, 0.6, VIEW_H - 20, 200);

    // 基地平台 + 旗帜
    s.add.image(PLAYER_BASE_X, GROUND_Y + 6, 'platform_main').setOrigin(0.5, 1).setDepth(-50).setScale(0.55);
    s.add.image(ENEMY_BASE_X, GROUND_Y + 6, 'platform_main').setOrigin(0.5, 1).setDepth(-50).setScale(0.55).setFlipX(true);
    s.add.image(PLAYER_BASE_X, GROUND_Y - 90, 'decor_flag_player').setOrigin(0.5, 1).setDepth(-40);
    this.enemyFlag = s.add.image(FLAG_X, GROUND_Y - 90, 'decor_flag_enemy').setOrigin(0.5, 1).setDepth(-40);
    s.add.image(FLAG_X, GROUND_Y - 40, 'decor_flag_enemy').setOrigin(0.5, 1).setDepth(5).setScale(0.6).setAlpha(0.0); // 复用作光柱底

    // 光环 / 血条图层
    this.auraGfx = s.add.graphics().setDepth(2);
    this.hpGfx = s.add.graphics().setDepth(950);

    // 指挥官
    this.commander = new Commander(s, PLAYER_BASE_X + 40, GROUND_Y);
    this.units.push(this.commander);

    // 敌军
    this._spawnEnemies();

    // 相机
    s.cameras.main.setBounds(0, 0, WORLD_W, VIEW_H);
    s.cameras.main.scrollX = 0;

    // 输入
    this.keys = s.input.keyboard.addKeys('A,D,LEFT,RIGHT,W,Q,E,SPACE,ESC');
    this.dragging = false;
    s.input.on('pointerdown', p => { this.dragging = true; this.commander.targetX = p.worldX; });
    s.input.on('pointermove', p => { if (this.dragging) this.commander.targetX = p.worldX; });
    s.input.on('pointerup', () => { this.dragging = false; });

    // 引导：仅首关且本机从未看过时才弹出（重试首关/进二关不再弹）
    let seen = false;
    try { seen = localStorage.getItem('wm_tut_seen') === '1'; } catch (e) {}
    if (this.levelIndex === 0 && !seen) {
      this.ui.showTutorial(() => { this._tutDone = true; try { localStorage.setItem('wm_tut_seen', '1'); } catch (e) {} });
      this._tutDone = false;
    } else {
      this._tutDone = true;
    }

    SDK.newRun();
  }

  _ensureBulletTexture() {
    if (this.scene.textures.exists('fx_bullet')) return;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1); g.fillCircle(5, 5, 4);
    g.generateTexture('fx_bullet', 10, 10); g.destroy();
  }

  _spawnEnemies() {
    const lvl = LEVELS[this.levelIndex];
    const plan = [];
    for (const e of lvl.enemies) for (let i = 0; i < e.count; i++) plan.push(e.type);
    // 在右侧战场均匀铺开，从敌基向左
    const left = 1250, right = ENEMY_BASE_X - 40;
    const span = right - left;
    plan.forEach((type, i) => {
      const kind = ENEMY_KIND[type];
      const x = left + span * (i / Math.max(1, plan.length - 1)) + (Math.random() * 30 - 15);
      const y = kind === 'air' ? GROUND_AIR_Y + (Math.random() * 30 - 15) : GROUND_Y + (Math.random() * 10 - 5);
      const stat = GAME.enemyUnits[type];
      const u = makeEnemyUnit(this.scene, type, x, y, { ...stat, kind });
      u.elite = !!ELITE[type];
      this.units.push(u);
    });
  }

  /* ---------- 部署 / 技能（UI 调用） ---------- */
  canAfford(role) { return this.coins >= GAME.units[role].cost; }
  deploy(role) {
    if (this.phase !== 'play') return false;
    if (!this.unlocked.has(role)) return false;
    const cost = GAME.units[role].cost;
    if (this.coins < cost) { Audio.play('ui_click'); return false; }
    this.coins -= cost;
    const x = PLAYER_BASE_X + 30 + Math.random() * 60;
    const u = makePlayerUnit(this.scene, role, x, GROUND_Y + (Math.random() * 8 - 4));
    this.units.push(u);
    Audio.play('ui_upgrade');
    if (!this._tutDone) { this._tutDone = true; this.ui.hideTutorial(); }
    return true;
  }
  useSkill(name) {
    if (this.phase !== 'play') return false;
    const sk = SKILLS[name]; if (!sk) return false;
    // 次数校验：本场已用完则直接提示，不再触发清屏效果
    if (this.skillCharges[name] <= 0) { this.ui.toast(t('skill_empty')); return false; }
    if (this.scene.time.now < this.skillReady[name]) return false;
    this.skillCharges[name] -= 1;
    this.skillReady[name] = this.scene.time.now + sk.cd;
    Audio.play('ui_upgrade');
    if (name === 'airstrike') this._doAirstrike();
    else if (name === 'reinforce') this._doReinforce();
    else if (name === 'nuke') this._doNuke();
    return true;
  }
  rechargeSkillsViaAd() {
    // 广告奖励只补次数并清空冷却，不再免费补一发核弹（旧逻辑等于多给一个秒杀按钮）
    for (const k in SKILLS) {
      this.skillReady[k] = 0;
      this.skillCharges[k] = Math.min(GAME.skillCharges[k], this.skillCharges[k] + 1);
    }
  }
  /** 技能范围内（以镜头中心为圆心）的活敌；不再按“全屏”判定，避免一键清场 */
  _enemiesNear(x, radius) {
    return this.units.filter(u => u.side === 'enemy' && u.alive && Math.abs(u.x - x) <= radius);
  }
  _doAirstrike() {
    const cam = this.scene.cameras.main;
    const cx = cam.scrollX + VIEW_W / 2;
    this._fx('fx_skill_airstrike', cx, GROUND_Y - 120, 2.2, 700);
    this._enemiesNear(cx, GAME.skillRadius.airstrike).forEach(u => u.takeDamage(GAME.skillDamage.airstrike, false));
  }
  _doReinforce() {
    for (let i = 0; i < 3; i++) {
      const x = this.commander.x - 40 + i * 34;
      const u = makePlayerUnit(this.scene, 'recruit', x, GROUND_Y);
      this.units.push(u);
      this._fx('fx_flash', x, GROUND_Y - 30, 1, 360);
    }
  }
  _doNuke() {
    const cam = this.scene.cameras.main;
    const cx = cam.scrollX + VIEW_W / 2;
    this._fx('fx_explosion', cx, GROUND_Y - 40, 3.4, 700);
    Audio.play('big_explosion');
    this._enemiesNear(cx, GAME.skillRadius.nuke).forEach(u => u.takeDamage(GAME.skillDamage.nuke, false));
  }

  /* ---------- 帧更新 ---------- */
  update(time, delta) {
    if (this.phase !== 'play') { this._drawAura(); return; }
    const dt = Math.min(50, delta);
    this._dt = dt;
    this.elapsed += dt;
    this._updateCommander(dt);
    this._updateUnits(dt);
    this._updateBullets(dt);
    this._drawHpBars();
    this._drawAura();
    this._updateCamera(dt);
    this._checkEnd();
    this._pushHud();
  }

  _updateCommander(dt) {
    const c = this.commander; if (c.dead) return;
    const k = this.keys;
    const f = dt / 16.67;
    let mv = 0;
    if (k.A.isDown || k.LEFT.isDown) mv -= 1;
    if (k.D.isDown || k.RIGHT.isDown) mv += 1;
    if (mv !== 0) { c.targetX = c.x + mv * c.speed * f; }
    const dx = c.targetX - c.x;
    if (Math.abs(dx) > 2) {
      const step = Math.sign(dx) * Math.min(Math.abs(dx), c.speed * f);
      let nx = c.x + step;
      // 前进时不得穿过前方地面敌军：贴到接触距离即停（撤退不受限制）
      if (step > 0) {
        let cap = ENEMY_BASE_X - 30;
        for (const o of this.units) {
          if (!o.alive || o.side === 'player' || o.kind === 'air') continue;
          if (o.x > c.x && o.x - 44 < cap) cap = o.x - 44;
        }
        nx = Math.min(nx, cap);
      }
      nx = Math.max(PLAYER_BASE_X - 10, Math.min(ENEMY_BASE_X - 30, nx));
      c.x = nx;
      c.faceTo(nx + step);
      c.setBaseAnim('run');
    } else c.setBaseAnim('idle');
    c.sprite.setPosition(c.x, GROUND_Y);
    c.sprite.setDepth(GROUND_Y);
    // 指挥官自动开火
    let best = null, bestD = 1e9;
    for (const o of this.units) {
      if (!o.alive || o.side === 'player') continue;
      const d = Math.abs(o.x - c.x) + Math.abs(o.y - c.y) * 0.2;
      if (d < bestD) { bestD = d; best = o; }
    }
    if (best && bestD <= c.range) {
      c.faceTo(best.x);
      if (this.scene.time.now - c.lastFire >= c.rate) {
        c.lastFire = this.scene.time.now;
        c.playAnim('shoot', true);
        this._fire(c, best);
      }
    }
  }

  /** 前方最近的同层敌军位置：地面单位不会被空中单位挡住，避免空中单位把地面部队卡死 */
  _blockAhead(u) {
    const dir = u.side === 'player' ? 1 : -1;
    const air = u.kind === 'air';
    let nearest = null;
    for (const o of this.units) {
      if (!o.alive || o.side === u.side) continue;
      if ((o.kind === 'air') !== air) continue;      // 只比较同一高度层
      const ahead = (o.x - u.x) * dir;
      if (ahead <= 0) continue;                     // 只挡前方，身后的敌人不算路障
      if (nearest === null || ahead < nearest.ahead) nearest = { ahead, x: o.x };
    }
    if (!nearest) return null;
    const gap = u.role === 'e_boss' ? 52 : (u.kind === 'vehicle' ? 58 : (air ? 70 : 34));
    return nearest.x - dir * gap;
  }

  _updateUnits(dt) {
    const step = dt / 16.67;
    const toKill = [];
    for (const u of this.units) {
      if (u.isCommander) continue;        // 指挥官由 _updateCommander 控制
      // —— 死亡单位的延迟清理（必须在 alive 判断之前处理）——
      if (!u.alive) {
        if (u.dead && !u._deathT) u._deathT = this.scene.time.now;
        if (u.dead && !u._toRemove && this.scene.time.now - (u._deathT || 0) > 600) u._toRemove = true;
        if (u._toRemove) toKill.push(u);
        continue;
      }
      // 目标获取
      let best = null, bestD = 1e9;
      for (const o of this.units) {
        if (!o.alive || o.side === u.side) continue;
        const d = Math.abs(o.x - u.x) + Math.abs(o.y - u.y) * 0.2;
        if (d < bestD) { bestD = d; best = o; }
      }
      u.target = (best && bestD <= u.range) ? best : null;

      if (u.target) {
        u.faceTo(u.target.x);
        const act = (u.kind === 'vehicle' || u.kind === 'air') ? 'fire'
          : (u.role === 'e_boss' ? 'attack' : 'shoot');
        if (this.scene.time.now - u.lastFire >= u.rate) {
          u.lastFire = this.scene.time.now;
          u.playAnim(act, true);
          this._fire(u, u.target);
        }
      } else {
        const march = (u.role === 'e_boss') ? 'idle'
          : (u.kind === 'vehicle' ? 'move' : (u.kind === 'air' ? 'fly' : 'run'));
        u.setBaseAnim(march);
        // 行军时被前方同层敌军阻挡：停在接触距离，必须先交火清掉才能继续推进
        const stop = this._blockAhead(u);
        if (u.side === 'player') {
          if (u.x < FLAG_X) {
            u.x = stop === null
              ? u.x + u.speed * step
              : Math.min(u.x + u.speed * step, Math.max(u.x, stop));
          }
        } else if (u.x > PLAYER_BASE_X + 24) {
          u.x = stop === null
            ? u.x - u.speed * step
            : Math.max(u.x - u.speed * step, Math.min(u.x, stop));
        } else {
          // 攻击基地
          if (this.scene.time.now - u.lastFire >= 900) {
            u.lastFire = this.scene.time.now;
            this.baseHp = Math.max(0, this.baseHp - (u.elite ? 8 : 4));
            u.playAnim((u.kind === 'vehicle' || u.kind === 'air') ? 'fire' : 'shoot', true);
            this._fx('fx_hit_spark', PLAYER_BASE_X, GROUND_Y - 40, 1, 300);
          }
        }
      }
      // 垂直位置（空中单位漂浮）
      const yy = (u.kind === 'air') ? GROUND_AIR_Y + Math.sin(this.elapsed / 300 + u.bob) * 10 : GROUND_Y;
      u.y = yy;
      u.sprite.setPosition(u.x, yy);
      u.sprite.setDepth(yy);
    }
    // 统一清理（指挥官不被移除，且死亡等待动画放完再清）
    for (const u of toKill) this._killUnit(u);
    if (toKill.length) this.units = this.units.filter(u => !u.removed);
  }

  _fire(u, target) {
    const sx = u.x + u.facing * 18, sy = u.y - 34;
    const tx = target.x, ty = target.y - 30;
    this._fx('fx_muzzle', sx, sy, 1, 220);
    if (u.side === 'enemy') {
      Audio.play(u.role === 'e_boss' ? 'big_explosion' : 'bullet_fly', 0.25);
    } else {
      Audio.play(FIRE_SOUND[u.role] || 'shoot', 0.4);
    }
    const b = new Bullet(this.scene, sx, sy, tx, ty, u.side, () => {
      if (!target.alive) return;
      const protectedAura = target.side === 'player' && this.commander.alive &&
        Math.hypot(target.x - this.commander.x, target.y - GROUND_Y) <= GAME.auraRadius;
      target.takeDamage(u.dmg, protectedAura);
      this._fx('fx_hit_spark', tx, ty, 1, 280);
      if (target.dead) Audio.play('hit', 0.5);
    });
    this.bullets.push(b);
  }

  _updateBullets(dt) {
    for (const b of this.bullets) b.update(dt);
    this.bullets = this.bullets.filter(b => { if (b.dead) { b.destroy(); return false; } return true; });
  }

  _killUnit(u) {
    if (u.removed) return;
    // 奖励
    if (u.side === 'enemy') {
      this.coins += GAME.coinPerKill;
      if (u.elite) { this.medals += ELITE[u.role] || 1; this._checkRankUp(); }
      Audio.play('explosion', 0.3);
      this._fx(u.kind === 'vehicle' || u.kind === 'boss' ? 'fx_explosion' : 'fx_death_poof', u.x, u.y - 30, u.kind === 'boss' ? 2 : 1, 420);
      if (u.role === 'e_boss') this._fx('fx_flag_capture', FLAG_X, GROUND_Y - 120, 1.4, 600);
    }
    u.destroy(); // 置 removed=true，由外层 filter 移除
  }

  _checkRankUp() {
    const nr = this._rankFromMedals(this.medals);
    if (nr > this.rank) {
      this.rank = nr;
      this.unlocked = this._unlockedFromRank(this.rank);
      Audio.play('win', 0.4);
      this.ui.toast(t('rank_up') + ' · ' + t(GAME.ranks[this.rank - 1].nameKey));
    }
  }

  _drawHpBars() {
    const g = this.hpGfx; g.clear();
    for (const u of this.units) {
      if (!u.alive || u.dead || u.isCommander) continue;
      const w = (u.kind === 'vehicle' || u.kind === 'boss') ? 46 : 30;
      const x = u.x - w / 2, y = u.y - 56;
      const ratio = Math.max(0, u.hp / u.maxHp);
      g.fillStyle(0x000000, 0.45); g.fillRect(x - 1, y - 1, w + 2, 5);
      g.fillStyle(u.side === 'player' ? 0x4fd16b : 0xe8483a, 1); g.fillRect(x, y, w * ratio, 3);
    }
  }

  _drawAura() {
    const g = this.auraGfx; g.clear();
    const c = this.commander;
    if (!c || c.dead) return;
    const pulse = 0.10 + Math.sin(this.elapsed / 240) * 0.04;
    g.fillStyle(0x49b6ff, pulse);
    g.fillCircle(c.x, GROUND_Y - 26, GAME.auraRadius);
    g.lineStyle(2, 0x9fe0ff, 0.35 + pulse);
    g.strokeCircle(c.x, GROUND_Y - 26, GAME.auraRadius);
    // 敌旗占领进度：守军未清时红色满格（表示被压制），清空后绿色累积到满即胜利
    if (this._flagCapturers > 0) {
      const y = GROUND_Y - 150, w = 110;
      const ratio = Math.max(0, Math.min(1, this.captureT / GAME.flagCaptureMs));
      g.fillStyle(0x000000, 0.55); g.fillRect(FLAG_X - w / 2, y, w, 9);
      g.fillStyle(this._flagBlocked ? 0xe8483a : 0x4fd16b, 1);
      g.fillRect(FLAG_X - w / 2, y, this._flagBlocked ? w : w * ratio, 9);
    }
  }

  _updateCamera(dt) {
    const cam = this.scene.cameras.main;
    let maxX = PLAYER_BASE_X;
    for (const u of this.units) if (u.side === 'player' && u.alive) maxX = Math.max(maxX, u.x);
    let target = maxX - VIEW_W * 0.42;
    target = Math.max(0, Math.min(WORLD_W - VIEW_W, target));
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dt / 400);
  }

  _checkEnd() {
    // 占领规则：必须先清空敌旗守备区（flagZoneRadius）内的敌军，再在旗边坚持 flagCaptureMs；
    // 单纯绕过敌人跑到旗子不再直接胜利，守军未清时只提示并显示红色进度条。
    const capturers = this.units.filter(u => u.side === 'player' && u.alive && u.x >= FLAG_X - GAME.flagCaptureRadius);
    const defenders = this.units.filter(u => u.side === 'enemy' && u.alive && Math.abs(u.x - FLAG_X) <= GAME.flagZoneRadius);
    this._flagCapturers = capturers.length;
    this._flagBlocked = capturers.length > 0 && defenders.length > 0;
    if (capturers.length && !defenders.length) {
      this.captureT += this._dt || 0;
      if (this.captureT >= GAME.flagCaptureMs) { this._win(); return; }
    } else {
      this.captureT = 0;
      if (this._flagBlocked && this.scene.time.now - this._lastFlagToast > 5000) {
        this._lastFlagToast = this.scene.time.now;
        this.ui.toast(t('flag_defended'));
      }
    }
    // 失败：指挥官阵亡 或 基地被破
    if (this.commander.dead || this.baseHp <= 0) { this._lose(); return; }
  }

  _win() {
    if (this.phase !== 'play') return;
    this.phase = 'win';
    Audio.play('win', 0.5);
    this._fx('fx_flag_capture', FLAG_X, GROUND_Y - 120, 2, 900);
    SDK.levelCleared({ level: this.levelIndex + 1 });
    SDK.track('level_cleared', { level: this.levelIndex + 1 });
    this.onWin({ level: this.levelIndex, medals: this.medals, rank: this.rank });
  }
  _lose() {
    if (this.phase !== 'play') return;
    this.phase = 'lose';
    Audio.play('lose', 0.5);
    SDK.gameOver({ level: this.levelIndex + 1 });
    this.onLose({ level: this.levelIndex, medals: this.medals, rank: this.rank });
  }

  revive() {
    const c = this.commander;
    c.dead = false; c.removed = false; c.hp = c.maxHp; c.invulnUntil = this.scene.time.now + 3000;
    c._toRemove = false; c._deathT = 0;
    c.x = PLAYER_BASE_X + 40; c.sprite.setPosition(c.x, GROUND_Y); c.sprite.setVisible(true);
    c.anim.dead = false; c.anim.busy = false; c.anim._pending = null; c.anim.current = c.anim.base;
    c.anim.play('idle');
    // 推开附近敌人
    for (const u of this.units) if (u.side === 'enemy' && u.x < PLAYER_BASE_X + 600) u.x = Math.min(ENEMY_BASE_X, u.x + 320);
    this.baseHp = Math.max(40, this.baseHp);
    this.phase = 'play';
  }

  _fx(key, x, y, scale, life) {
    const img = this.scene.add.image(x, y, key).setDepth(940);
    img.setScale(scale * 0.4); img.setAlpha(0.95);
    this.scene.tweens.add({ targets: img, scale: scale, alpha: 0, duration: life, ease: 'Quad.easeOut',
      onComplete: () => img.destroy() });
    return img;
  }

  _pushHud() {
    const sk = {};
    for (const k in SKILLS) {
      const left = Math.max(0, this.skillReady[k] - this.scene.time.now);
      sk[k] = { ready: left <= 0, leftMs: left, cd: SKILLS[k].cd, key: SKILLS[k].key, label: t(SKILLS[k].label),
        charges: this.skillCharges[k], max: GAME.skillCharges[k] };
    }
    const afford = {};
    for (const r of this.unlocked) afford[r] = this.canAfford(r);
    this.ui.updateHud({
      coins: Math.floor(this.coins), medals: this.medals, rank: this.rank,
      level: this.levelIndex + 1, levelTotal: LEVELS.length,
      baseHp: this.baseHp, baseMax: BASE_MAX,
      commanderHp: this.commander ? Math.max(0, Math.ceil(this.commander.hp)) : 0,
      commanderMax: this.commander ? this.commander.maxHp : 1,
      unlocked: [...this.unlocked], afford, skills: sk,
      intro: t(LEVELS[this.levelIndex].introKey)
    });
  }

  destroy() {
    this.units.forEach(u => u.destroy && u.destroy());
    this.bullets.forEach(b => b.destroy && b.destroy());
    if (this.auraGfx) this.auraGfx.destroy();
    if (this.hpGfx) this.hpGfx.destroy();
  }
}
export default Battle;
