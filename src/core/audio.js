/* 音频：复用 local/audio 的 SFX，输出至 assets/audio/。首次用户交互后解锁播放。 */
import { ASSETS } from 'config/game.config.js';
const NativeAudio = window.Audio; // 避免被本模块导出的 Audio 常量遮蔽全局构造函数
const FILES = ['shoot', 'heavy_shoot', 'sniper_shoot', 'tank_fire', 'heli_fire', 'explosion', 'big_explosion', 'bullet_fly', 'ui_click', 'ui_upgrade', 'lose', 'hit', 'win'];
class AudioMgr {
  constructor() { this.map = {}; this.muted = false; this.unlocked = false; }
  init() {
    if (this.unlocked) return;
    this.unlocked = true;
    FILES.forEach(n => {
      try {
        const a = new NativeAudio(ASSETS.audio + n + '.wav');
        a.preload = 'auto'; a.volume = 0.45;
        // 首次手势内尝试播放一次以解锁浏览器自动播放策略（静默失败无妨）
        const unlock = a.play();
        if (unlock && unlock.then) unlock.then(() => { try { a.pause(); a.currentTime = 0; } catch (e) {} }).catch(() => {});
        this.map[n] = a;
      } catch (e) {}
    });
    const h = () => { window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h); };
    window.addEventListener('pointerdown', h); window.addEventListener('keydown', h);
  }
  play(name, vol = 0.5) {
    if (!this.unlocked) this.init(); // 首次播放时若尚未解锁（手势未触发监听）也确保初始化
    if (this.muted) return;
    const a = this.map[name]; if (!a) return;
    try {
      const b = a.cloneNode(true);
      b.volume = vol;
      const p = b.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
  setMuted(m) { this.muted = m; }
}
export const Audio = new AudioMgr();
export default Audio;
