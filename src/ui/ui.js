/* =====================================================================
 * WAR MASTER · UI 管理器（HUD / 部署 / 技能 / 教程 / 结算 / 分享面板）
 * ---------------------------------------------------------------------
 * 全部为 DOM 覆盖层，叠在 Phaser 画布之上；军事金属 HUD 风格（红线 8/12）。
 * 使用烘焙 UI 图（ui_panel_* / ui_btn_* / ui_coin_* / ui_rank_chip / ui_icon_*）。
 * 文案全部来自 locales.js（默认 EN，禁止中英混排）。
 * ===================================================================== */
import { t } from 'src/core/i18n.js';
import { GAME } from 'config/game.config.js';
import { Share } from 'src/core/share.js';
import { Audio } from 'src/core/audio.js';

const PLAYER_UNITS = ['recruit', 'heavy', 'sniper', 'tank', 'heli'];
const UNIT_NAME = { recruit: 'Rifleman', heavy: 'Heavy', sniper: 'Sniper', tank: 'Tank', heli: 'Heli' };

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

export class UIManager {
  constructor(root) {
    this.root = root;
    this.handlers = {};
    this._build();
  }
  setHandlers(h) { Object.assign(this.handlers, h); }

  _build() {
    // 顶部 HUD
    this.top = el('div', 'wm-top');
    this.lvlChip = el('div', 'wm-chip', `<span class="wm-k">LV</span><b id="wm-lv">1</b>`);
    this.rankChip = el('div', 'wm-chip wm-rank');
    this.rankChip.innerHTML = `<img src="assets/images/ui/ui_rank_chip.png" alt=""><span id="wm-rank">1</span>`;
    const res = el('div', 'wm-res');
    res.innerHTML = `<span class="wm-coin"><img src="assets/images/ui/ui_coin_silver.png" alt=""> <b id="wm-coins">0</b></span>` +
                    `<span class="wm-medal"><img src="assets/images/ui/ui_coin_gold.png" alt=""> <b id="wm-medals">0</b></span>`;
    const right = el('div', 'wm-top-right');
    this.btnPause = el('button', 'wm-ico', '❚❚');
    this.btnMute = el('button', 'wm-ico', '♪');
    this.btnShare = el('button', 'wm-ico wm-share', '⤴');
    this.btnPause.onclick = () => { Audio.play('ui_click'); this.handlers.onPause && this.handlers.onPause(); };
    this.btnMute.onclick = () => { const m = this.handlers.onMute && this.handlers.onMute(); this.btnMute.textContent = m ? '✕' : '♪'; this.btnMute.classList.toggle('off', m); };
    this.btnShare.onclick = () => { Audio.play('ui_click'); this.openShare(); };
    right.append(this.btnPause, this.btnMute, this.btnShare);
    this.baseWrap = el('div', 'wm-base');
    this.baseWrap.innerHTML = `<span class="wm-base-lbl">BASE</span><div class="wm-bar"><i id="wm-base-fill"></i></div>`;
    this.top.append(this.lvlChip, this.rankChip, this.baseWrap, res, right);

    // 指挥官血条（左下）
    this.cmdWrap = el('div', 'wm-cmd');
    this.cmdWrap.innerHTML = `<span class="wm-cmd-lbl">CMD</span><div class="wm-bar wm-bar-cmd"><i id="wm-cmd-fill"></i></div>`;

    // 底部部署 + 技能
    this.bottom = el('div', 'wm-bottom');
    this.deploy = el('div', 'wm-deploy');
    this.deployBtns = {};
    for (const r of PLAYER_UNITS) {
      const cost = GAME.units[r].cost;
      const b = el('button', 'wm-dbtn', `<img class="wm-dicon" src="assets/images/ui/ui_icon_${r === 'recruit' ? 'rifle' : r === 'heavy' ? 'lmg' : r === 'sniper' ? 'sniper' : r === 'tank' ? 'tank' : 'heli'}.png" alt=""><b>${UNIT_NAME[r]}</b><i>$${cost}</i>`);
      b.onclick = () => { Audio.play('ui_click'); this.handlers.onDeploy && this.handlers.onDeploy(r); };
      this.deployBtns[r] = b; this.deploy.append(b);
    }
    this.skills = el('div', 'wm-skills');
    this.skillBtns = {};
    const SK = [['airstrike', '☁', 'Airstrike'], ['reinforce', '⚑', 'Reinforce'], ['nuke', '☢', 'Nuke']];
    for (const [k, ic, lbl] of SK) {
      const b = el('button', 'wm-sbtn', `<span class="wm-skey">${k === 'airstrike' ? 'Q' : k === 'reinforce' ? 'W' : 'E'}</span><span class="wm-sic">${ic}</span><span class="wm-slbl">${lbl}</span><i class="wm-cd"></i>`);
      b.onclick = () => { Audio.play('ui_click'); this.handlers.onSkill && this.handlers.onSkill(k); };
      this.skillBtns[k] = b; this.skills.append(b);
    }
    this.adSkill = el('button', 'wm-adbtn', `+<span>${t('ad_recharge')}</span>`);
    this.adSkill.onclick = () => { Audio.play('ui_click'); this.handlers.onAdRecharge && this.handlers.onAdRecharge(); };
    this.bottom.append(this.deploy, this.skills, this.adSkill);

    // 教程层
    this.tut = el('div', 'wm-tut');
    this.tut.innerHTML = `<div class="wm-tut-card">
      <h3>${t('tutorialTitle')}</h3>
      <p>🎮 <b>${t('tutorialMove')}</b></p>
      <p>🪖 ${t('tutorialDeploy')}</p>
      <p>🚩 ${t('tutorialGoal')}</p>
      <button class="wm-btn-primary">${t('tutorialOk')}</button>
    </div>`;
    this.tut.querySelector('button').onclick = () => this.hideTutorial(true);

    // toast
    this.toastEl = el('div', 'wm-toast');

    // 模态层（结算 / 暂停 / 分享）
    this.modal = el('div', 'wm-modal');
    this.modal.style.display = 'none';

    this.root.append(this.top, this.cmdWrap, this.bottom, this.tut, this.toastEl, this.modal);
    this.hideTutorial();
  }

  showTutorial(onClose) { this._tutClose = onClose; this.tut.style.display = 'flex'; this.tut.classList.add('show'); this._tutTimer = setTimeout(() => this.hideTutorial(true), 8000); }
  hideTutorial(manual) {
    clearTimeout(this._tutTimer);
    this.tut.classList.remove('show'); this.tut.style.display = 'none';
    if (manual && this._tutClose) { const f = this._tutClose; this._tutClose = null; f(); }
  }

  updateHud(s) {
    const $ = id => document.getElementById(id);
    $('wm-lv').textContent = s.level + '/' + s.levelTotal;
    $('wm-rank').textContent = s.rank;
    $('wm-coins').textContent = s.coins;
    $('wm-medals').textContent = s.medals;
    $('wm-base-fill').style.width = Math.max(0, s.baseHp / s.baseMax * 100) + '%';
    $('wm-cmd-fill').style.width = Math.max(0, s.commanderHp / s.commanderMax * 100) + '%';
    // 部署按钮可用性
    for (const r of PLAYER_UNITS) {
      const b = this.deployBtns[r]; const unlocked = s.unlocked.includes(r); const afford = s.afford[r];
      b.classList.toggle('locked', !unlocked);
      b.classList.toggle('poor', unlocked && !afford);
      b.disabled = !unlocked || !afford;
    }
    // 技能冷却与剩余次数：次数用完按钮变暗，点击/键盘会提示补充
    for (const k in this.skillBtns) {
      const st = s.skills[k]; const b = this.skillBtns[k];
      const cd = b.querySelector('.wm-cd');
      const lbl = b.querySelector('.wm-slbl');
      if (lbl) lbl.textContent = st.charges > 0 ? st.label + ' ×' + st.charges : st.label;
      b.classList.toggle('empty', st.charges <= 0);
      if (st.ready) { b.classList.remove('cd'); cd.style.height = '0%'; }
      else { b.classList.add('cd'); cd.style.height = Math.min(100, st.leftMs / st.cd * 100) + '%'; }
    }
  }

  toast(msg) {
    this.toastEl.textContent = msg; this.toastEl.classList.add('show');
    clearTimeout(this._toastT); this._toastT = setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  /* ---------- 结算面板 ---------- */
  showResult(data) {
    this._resultData = data;            // 供分享返回时重建
    const win = data.win;
    this.modal.className = 'wm-modal ' + (win ? 'wm-win' : 'wm-lose');
    const medals = data.medals || 0;
    let html = `<div class="wm-panel" style="background-image:url('assets/images/ui/ui_panel_result.png')">
      <h2 class="wm-result-title">${win ? t('victory') : t('defeat')}</h2>
      <p class="wm-result-sub">${win ? t('victory_sub') : t('defeat_sub')}</p>
      <div class="wm-result-stats">
        <span><img src="assets/images/ui/ui_coin_gold.png"> ${medals} ${t('medals')}</span>
        <span class="wm-rank-line"><img src="assets/images/ui/ui_rank_chip.png"> ${t('rank')} ${data.rank || 1}</span>
      </div>
      <div class="wm-result-btns"></div>
    </div>`;
    this.modal.innerHTML = html;
    this.modal.style.display = 'flex';
    const box = this.modal.querySelector('.wm-result-btns');
    if (win) {
      const next = this._mkBtn(t('btn_next'), 'wm-btn-primary', async () => { this.closeModal(); this.handlers.onNext && this.handlers.onNext(); });
      const replay = this._mkBtn(t('btn_replay'), 'wm-btn-secondary', () => { this.closeModal(); this.handlers.onRetry && this.handlers.onRetry(); });
      const dbl = this._mkBtn(t('btn_double'), 'wm-btn-ad', async () => { this._adBusy(dbl); const ok = await (this.handlers.onAdDouble && this.handlers.onAdDouble()); if (ok) this.toast(t('double_ok')); });
      const share = this._mkBtn(t('btn_share'), 'wm-btn-share', () => this.openShare(() => this.showResult(this._resultData)));
      box.append(next, replay, dbl, share);
    } else {
      const rev = this._mkBtn(t('btn_revive'), 'wm-btn-ad', async () => { this._adBusy(rev); const ok = await (this.handlers.onRevive && this.handlers.onRevive()); if (ok) this.closeModal(); });
      const retry = this._mkBtn(t('btn_retry'), 'wm-btn-primary', () => { this.closeModal(); this.handlers.onRetry && this.handlers.onRetry(); });
      const share = this._mkBtn(t('btn_share'), 'wm-btn-share', () => this.openShare(() => this.showResult(this._resultData)));
      box.append(rev, retry, share);
    }
  }
  _mkBtn(label, cls, fn) { const b = el('button', cls, label); b.onclick = fn; return b; }
  _adBusy(b) { b.disabled = true; const t0 = b.textContent; b.textContent = t('ad_loading'); setTimeout(() => { b.disabled = false; b.textContent = t0; }, 400); }
  closeModal() { this.modal.style.display = 'none'; this.modal.innerHTML = ''; }

  /* ---------- 暂停 ---------- */
  showPause() {
    this.modal.className = 'wm-modal wm-pause';
    this.modal.innerHTML = `<div class="wm-panel" style="background-image:url('assets/images/ui/ui_panel_pause.png')">
      <h2>${t('paused')}</h2>
      <div class="wm-result-btns">
        <button class="wm-btn-primary">${t('btn_resume')}</button>
        <button class="wm-btn-secondary">${t('btn_restart')}</button>
        <button class="wm-btn-share">${t('btn_share')}</button>
      </div></div>`;
    this.modal.style.display = 'flex';
    const [resume, restart, share] = this.modal.querySelectorAll('.wm-result-btns button');
    resume.onclick = () => { this.closeModal(); this.handlers.onResume && this.handlers.onResume(); };
    restart.onclick = () => { this.closeModal(); this.handlers.onRetry && this.handlers.onRetry(); };
    share.onclick = () => this.openShare(() => this.showPause());
  }

  /* ---------- 分享面板 ---------- */
  openShare(returnCb) {
    Audio.play('ui_click');
    this._shareReturn = (typeof returnCb === 'function') ? returnCb : null;
    const nick = Share.getNick();
    this.modal.className = 'wm-modal wm-share-modal';
    const plats = Share.list().map(p => `<button class="wm-share-plat" data-k="${p.key}" style="--c:${p.color}">${p.name}</button>`).join('');
    this.modal.innerHTML = `<div class="wm-panel wm-share-card" style="background-image:url('assets/images/ui/ui_share_panel.png')">
      <h2>${t('share_title')}</h2>
      <input class="wm-nick" id="wm-nick" maxlength="16" placeholder="${t('share_nick_ph')}" value="${nick}">
      <div class="wm-share-plats">${plats}</div>
      <div class="wm-share-prev"><img id="wm-card" alt=""><div class="wm-share-hint">${t('share_card_hint')}</div></div>
      <button class="wm-btn-secondary wm-share-close">${t('btn_close')}</button>
    </div>`;
    this.modal.style.display = 'flex';
    const nickInput = this.modal.querySelector('#wm-nick');
    const cardImg = this.modal.querySelector('#wm-card');
    const render = () => { Share.setNick(nickInput.value); cardImg.src = Share.buildCard(nickInput.value, this._shareLevel || 1); };
    nickInput.oninput = render; render();
    this.modal.querySelectorAll('.wm-share-plat').forEach(b => {
      b.onclick = async () => {
        Audio.play('ui_click');
        const k = b.getAttribute('data-k');
        const ok = await Share.share(k, { nick: nickInput.value, level: this._shareLevel || 1, url: Share.platforms.find(p => p.key === k) ? undefined : undefined });
        this.toast(t('share_done'));
      };
    });
    this.modal.querySelector('.wm-share-close').onclick = () => {
      this.closeModal();
      if (this._shareReturn) { const f = this._shareReturn; this._shareReturn = null; f(); }
    };
  }
  setShareLevel(lv) { this._shareLevel = lv; }

  destroy() { this.root.innerHTML = ''; }
}
export default UIManager;
