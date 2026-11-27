/* =====================================================================
 * WAR MASTER · SDK 统一封装（域名锁 / 广告 / 埋点 / 存档 / 分享）
 * ---------------------------------------------------------------------
 * 线上 SDK 由 index.html 的 <script src=".../pipysdk.min.js"> 注入，
 * 全局对象 window.PipyGames。本地/其它环境自动降级（广告视为成功、不阻塞）。
 * ===================================================================== */
import { SDK_CONFIG } from 'config/game.config.js';
import { DOMAIN_CONFIG, SHARE_BASE_URL } from 'config/domains.config.js';

class SDKWrapper {
  constructor() {
    this.ready = false;
    this.domainOk = true;
    this.raw = null;
    this._onPause = null;
  }
  async init() {
    this.ready = true;
    const P = window.PipyGames;
    if (P && P.ready && typeof P.ready.then === 'function') { try { await P.ready; } catch (e) {} }
    this.raw = window.PipyGames || null;
    if (this.raw && this.raw.onPauseRequest && this._onPause) {
      try { this.raw.onPauseRequest(this._onPause); } catch (e) {}
    }
    return this;
  }
  onPauseRequest(cb) { this._onPause = cb; }

  static _hostAllowed() {
    if (!DOMAIN_CONFIG.enabled) return true;
    const proto = location.protocol;
    if (proto === 'file:' || proto === 'about:' || proto === 'blob:') return DOMAIN_CONFIG.allowFileProtocol;
    const host = (location.hostname || '').toLowerCase();
    if (!host) return DOMAIN_CONFIG.allowFileProtocol;
    return DOMAIN_CONFIG.allowedHosts.some(h => host === h.toLowerCase() || host.endsWith('.' + h.toLowerCase()));
  }

  /** 返回 true=允许运行；未授权时倒计时 3 秒跳转 */
  guardDomain(onLock, onTick) {
    this.domainOk = SDKWrapper._hostAllowed();
    if (this.domainOk) return true;
    const total = DOMAIN_CONFIG.redirectDelayMs;
    const started = performance.now();
    if (onLock) onLock(total);
    const tick = () => {
      const left = Math.max(0, total - (performance.now() - started));
      if (onTick) onTick(Math.ceil(left / 1000));
      if (left <= 0) { try { location.href = DOMAIN_CONFIG.redirectUrl; } catch (e) {} return; }
      setTimeout(tick, 200);
    };
    setTimeout(tick, 0);
    return false;
  }

  /* 埋点 */
  track(name, p = {}) { try { if (this.raw && typeof this.raw.track === 'function') this.raw.track(name, p); } catch (e) {} }
  newRun() { try { if (this.raw && this.raw.newRun) this.raw.newRun(); } catch (e) {} }
  levelCleared(p) { try { if (this.raw && this.raw.levelCleared) this.raw.levelCleared(p); } catch (e) {} }
  gameOver(p) { try { if (this.raw && this.raw.gameOver) this.raw.gameOver(p); } catch (e) {} }
  onAdStart(cb) { try { if (this.raw && this.raw.onAdStart) this.raw.onAdStart(cb); } catch (e) {} }
  onAdEnd(cb) { try { if (this.raw && this.raw.onAdEnd) this.raw.onAdEnd(cb); } catch (e) {} }

  /* 广告（看完给奖励；未接入时降级为直接成功，绝不卡玩法） */
  canShowAd(placement) { try { if (this.raw && this.raw.canShowAd) return this.raw.canShowAd(placement); } catch (e) {} return true; }
  async showRewarded(placement) {
    try { if (this.raw && this.raw.showRewarded) return await this.raw.showRewarded(placement); } catch (e) {}
    return true;
  }
  showInterstitial(placement, p) { try { if (this.raw && this.raw.showInterstitial) return this.raw.showInterstitial(placement, p); } catch (e) {} return false; }

  /* 存档 */
  loadSave() { let d = {}; try { d = JSON.parse(localStorage.getItem(SDK_CONFIG.storageKey) || '{}') || {}; } catch (e) {} return d; }
  saveState(o) { try { localStorage.setItem(SDK_CONFIG.storageKey, JSON.stringify(o)); } catch (e) {} }

  /* 分享链接 */
  shareUrl(nick, level) {
    const u = new URL(SHARE_BASE_URL);
    u.searchParams.set('ref', 'share');
    if (nick) u.searchParams.set('from', nick);
    if (level) u.searchParams.set('lv', String(level));
    return u.toString();
  }
}
export const SDK = new SDKWrapper();
export default SDK;
