/* =====================================================================
 * WAR MASTER · 分享模块（10 平台 + Canvas 分享卡 + 昵称）
 * ---------------------------------------------------------------------
 * 移动端优先 Web Share API；桌面端打开平台分享链接。
 * TikTok / IG / YT：用 Canvas 生成带 pipygames.com logo 的分享 PNG 卡片。
 * 流程：先弹昵称输入，模板文案 `@{昵称} invites you to play War Master`。
 * 全部走英文（默认 locale=en），禁止中英混排（红线 13）。
 * ===================================================================== */
import { SHARE_BASE_URL } from 'config/domains.config.js';
import { SDK } from 'src/core/sdk.js';

const PLATFORMS = [
  { key: 'facebook',  name: 'Facebook',  color: '#1877F2', web: u => `https://www.facebook.com/sharer/sharer.php?u=${enc(u.url)}` },
  { key: 'x',         name: 'X',         color: '#000000', web: u => `https://twitter.com/intent/tweet?text=${enc(u.text)}&url=${enc(u.url)}` },
  { key: 'reddit',    name: 'Reddit',    color: '#FF4500', web: u => `https://www.reddit.com/submit?url=${enc(u.url)}&title=${enc(u.text)}` },
  { key: 'discord',   name: 'Discord',   color: '#5865F2', web: u => `https://discord.com/channels/@me`, copy: true },
  { key: 'whatsapp',  name: 'WhatsApp',  color: '#25D366', web: u => `https://api.whatsapp.com/send?text=${enc(u.text + ' ' + u.url)}` },
  { key: 'telegram',  name: 'Telegram',  color: '#229ED9', web: u => `https://t.me/share/url?url=${enc(u.url)}&text=${enc(u.text)}` },
  { key: 'linkedin',  name: 'LinkedIn',  color: '#0A66C2', web: u => `https://www.linkedin.com/sharing/share-offsite/?url=${enc(u.url)}` },
  { key: 'youtube',   name: 'YouTube',   color: '#FF0000', web: u => `https://www.youtube.com/`, card: true },
  { key: 'tiktok',    name: 'TikTok',    color: '#010101', web: u => `https://www.tiktok.com/`, card: true },
  { key: 'instagram', name: 'Instagram', color: '#C13584', web: u => `https://www.instagram.com/`, card: true }
];

const NICK_KEY = 'war_master_nick';
function enc(s) { return encodeURIComponent(s); }

class ShareManager {
  constructor() { this.platforms = PLATFORMS; }
  list() { return PLATFORMS.map(p => ({ key: p.key, name: p.name, color: p.color })); }
  getNick() { try { return localStorage.getItem(NICK_KEY) || ''; } catch (e) { return ''; } }
  setNick(n) { try { localStorage.setItem(NICK_KEY, n || ''); } catch (e) {} }

  /* 生成带 pipygames.com logo 的分享卡片（纯 Canvas 绘制，无外链不污染） */
  buildCard(nick, level) {
    const W = 600, H = 340;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    // 背景渐变 + 战争氛围
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b1d12'); g.addColorStop(0.5, '#5a2f1c'); g.addColorStop(1, '#9a5a2a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 顶部高光条
    x.fillStyle = 'rgba(255,210,140,0.18)'; x.fillRect(0, 0, W, 8);
    // 暗角
    const v = x.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.7);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    // 标题
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 14;
    x.fillStyle = '#ffe7b0'; x.font = 'bold 54px Georgia, serif';
    x.fillText('WAR MASTER', W / 2, 96);
    x.shadowBlur = 0;
    // 邀请文案
    const invite = `${nick || 'A friend'} invites you to play War Master!`;
    x.fillStyle = '#fff3d6'; x.font = '22px Georgia, serif';
    x.fillText(invite, W / 2, 158);
    // 关卡
    x.fillStyle = '#ffd27a'; x.font = 'bold 18px Georgia, serif';
    x.fillText(level ? `Level ${level} · Build your army · Capture the flag` : 'Build your army · Capture the flag', W / 2, 196);
    // pipygames.com logo 徽标
    x.fillStyle = 'rgba(0,0,0,0.35)'; this._round(x, W / 2 - 150, 232, 300, 64, 12); x.fill();
    x.fillStyle = '#ffe7b0'; x.font = 'bold 26px Georgia, serif';
    x.fillText('pipygames.com', W / 2, 264);
    // 星徽装饰
    x.fillStyle = 'rgba(255,210,140,0.9)';
    this._star(x, 40, 60, 14, 6); this._star(x, W - 40, 60, 14, 6);
    this._star(x, 70, H - 40, 9, 5); this._star(x, W - 70, H - 40, 9, 5);
    return c.toDataURL('image/png');
  }
  _round(x, rx, ry, w, h, r) { x.beginPath(); x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r); x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath(); }
  _star(x, cx, cy, R, n) { x.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? R * 0.45 : R; const a = (Math.PI / n) * i - Math.PI / 2; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); }

  /* 分享：返回 Promise<boolean> */
  async share(platformKey, ctx = {}) {
    const p = PLATFORMS.find(o => o.key === platformKey);
    if (!p) return false;
    const nick = (ctx.nick || this.getNick() || 'A friend').trim() || 'A friend';
    const url = ctx.url || SHARE_BASE_URL;
    const text = `${nick} invites you to play War Master!`;
    const payload = { url, text, nick, level: ctx.level };
    SDK.track('share', { platform: platformKey, level: ctx.level || 0 });

    // 移动端 Web Share
    if (navigator.share && navigator.canShare && (p.key === 'whatsapp' || p.key === 'telegram' || p.key === 'facebook')) {
      try { await navigator.share({ title: 'War Master', text, url }); return true; } catch (e) {}
    }
    // 需要卡片的平台 → 先下载卡片
    if (p.card) {
      try { this._download(this.buildCard(nick, ctx.level), 'war-master-invite.png'); } catch (e) {}
    }
    // 复制链接型（discord）
    if (p.copy) {
      try { navigator.clipboard && navigator.clipboard.writeText(url); } catch (e) {}
    }
    const link = p.web(payload);
    if (link) window.open(link, '_blank', 'noopener');
    return true;
  }

  _download(dataUrl, name) {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => a.remove(), 500);
  }
}
export const Share = new ShareManager();
export default Share;
