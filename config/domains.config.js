/* =====================================================================
 * WAR MASTER · 域名锁配置（唯一权威）
 * ---------------------------------------------------------------------
 * 仅 localhost / pipygames.com 可正常运行；
 * 其他域名：加载完成 3 秒后自动跳转 https://pipygames.com
 * 该对象会在 SDK 首次 init 时作为 { domain } 传入，覆盖 SDK 默认白名单。
 * ===================================================================== */
export const DOMAIN_CONFIG = {
  enabled: true,
  allowedHosts: [
    'localhost',
    '127.0.0.1',
    '::1',
    'pipygames.com',
    'www.pipygames.com'
  ],
  redirectUrl: 'https://pipygames.com',
  redirectDelayMs: 3000,
  allowFileProtocol: true,   // 本地双击 / 单文件预览放行
  allowIframe: true,
  debug: false
};

/* 分享落地页：出现在 OG、分享链接、分享卡片上 */
export const SHARE_BASE_URL = 'https://pipygames.com/games/war-master/';

export default DOMAIN_CONFIG;
