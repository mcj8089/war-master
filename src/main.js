/* =====================================================================
 * WAR MASTER · 入口（Phaser 引导 / 场景 / 关卡推进 / SDK / 域名锁）
 * ---------------------------------------------------------------------
 * Phaser 4.2.1 由 index.html 的 <script> 注入（全局 window.Phaser）。
 * 本模块仅负责：加载 → 引导场景 → 战斗场景 → 关卡推进 → 结算/广告。
 * ===================================================================== */
import 'src/sdk/gamesdk.js';                   // 本地无 SDK 时安装降级 mock
import { LEVELS } from 'config/levels.js';
import { SDK } from 'src/core/sdk.js';
import { Audio } from 'src/core/audio.js';
import { initI18n } from 'src/core/i18n.js';
import { loadAssets as loadAssetsFn } from 'src/core/loader.js';
import { buildAnims as buildAnimsFn } from 'src/core/animator.js';
import { Battle } from 'src/game/game.js';
import { UIManager } from 'src/ui/ui.js';

const Phaser = window.Phaser;

/* ---------- 加载界面控制（DOM） ---------- */
function setLoader(p) { const e = document.getElementById('loader-pct'); if (e) e.textContent = Math.round(p * 100) + '%'; }
function hideLoader() { const l = document.getElementById('loader'); if (l) { l.classList.add('hide'); setTimeout(() => l.remove(), 600); } }
function showLock(total) { const l = document.getElementById('loader'); if (!l) return; l.querySelector('.loader-tip').textContent = 'Unauthorized domain · redirecting…'; }
function updateLock(left) { const e = document.getElementById('loader-lock'); if (e) e.textContent = Math.ceil(left / 1000) + 's'; }

/* 音频在首次用户交互后解锁 */
window.addEventListener('pointerdown', () => Audio.init(), { once: true });
window.addEventListener('keydown', () => Audio.init(), { once: true });

class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    loadAssetsFn(this, p => setLoader(p));
  }
  create() {
    buildAnimsFn(this);
    SDK.init().then(() => {
      const ok = SDK.guardDomain(showLock, updateLock);
      if (!ok) { setLoader(1); return; } // 未授权：等待 3s 跳转
      const save = SDK.loadSave() || {};
      const startLevel = (typeof save.level === 'number') ? Math.min(LEVELS.length - 1, Math.max(0, save.level)) : 0;
      const medals = save.medals || 0;
      this.scene.start('game', { level: startLevel, medals });
    });
  }
}

class GameScene extends Phaser.Scene {
  constructor() { super('game'); }
  init(data) {
    this.level = data && data.level ? data.level : 0;
    this.medals = data && data.medals ? data.medals : 0;
  }
  create() {
    hideLoader();
    initI18n();
    Audio.init(); // 尽早建立音频缓冲（首次用户手势内 cloneNode().play() 即解锁）
    const uiRoot = document.getElementById('ui');
    uiRoot.innerHTML = '';
    this.ui = new UIManager(uiRoot);
    this.ui.setShareLevel(this.level + 1);
    window.__wm = this; // 自测调试钩子（无害）

    this.battle = new Battle(this, this.ui, {
      level: this.level, medals: this.medals,
      onWin: d => {
        const nl = Math.min(LEVELS.length - 1, d.level + 1);
        SDK.saveState({ level: nl, medals: d.medals, rank: d.rank });
        this.ui.setShareLevel(this.level + 1);
        this.ui.showResult({ win: true, level: this.level + 1, medals: d.medals, rank: d.rank });
      },
      onLose: d => {
        this.ui.setShareLevel(this.level + 1);
        this.ui.showResult({ win: false, level: this.level + 1, medals: d.medals, rank: d.rank });
      }
    });
    this.battle.create();
    window.__wmBattle = this.battle; // 自测调试钩子（无害）
    window.__wmAudio = Audio; // 自测调试钩子：验证音频管理器是否已初始化

    this.ui.setHandlers({
      onDeploy: r => this.battle.deploy(r),
      onSkill: n => this.battle.useSkill(n),
      onAdRecharge: async () => { const ok = await SDK.showRewarded('revive'); if (ok) this.battle.rechargeSkillsViaAd(); return ok; },
      onPause: () => this._pause(),
      onResume: () => this._resume(),
      onMute: () => Audio.toggleMute(),
      onNext: () => this._goto(this.level + 1),
      onRetry: () => this._goto(this.level),
      onRevive: async () => { const ok = await SDK.showRewarded('revive'); if (ok) this.battle.revive(); return ok; },
      onAdDouble: async () => await SDK.showRewarded('doubleCoins')
    });

    this.input.keyboard.on('keydown-ESC', () => this._pause());
    this.input.keyboard.on('keydown-SPACE', () => this._pause());
    // 技能键 Q/W/E 直接触发底部技能（与鼠标点击等价；useSkill 内部会校验 phase 与冷却）
    this.input.keyboard.on('keydown-Q', () => { if (this.battle) this.battle.useSkill('airstrike'); });
    this.input.keyboard.on('keydown-W', () => { if (this.battle) this.battle.useSkill('reinforce'); });
    this.input.keyboard.on('keydown-E', () => { if (this.battle) this.battle.useSkill('nuke'); });
  }
  _pause() { if (this.battle && this.battle.phase === 'play') { this.battle.phase = 'paused'; this.battle.dragging = false; this.ui.showPause(); } }
  _resume() { if (this.battle && this.battle.phase === 'paused') { this.battle.dragging = false; this.battle.phase = 'play'; } }
  _goto(n) {
    const lv = Math.max(0, Math.min(LEVELS.length - 1, n));
    const m = this.battle ? this.battle.medals : 0;
    this.ui.destroy();
    this.scene.restart({ level: lv, medals: m });
  }
  update(time, delta) { if (this.battle) this.battle.update(time, delta); }
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960, height: 540,
  backgroundColor: '#1a120b',
  pixelArt: false,
  roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, GameScene]
};

window.addEventListener('load', () => { new Phaser.Game(config); });
