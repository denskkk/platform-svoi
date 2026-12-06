/**
 * Відкриття посилань у мобільному застосунку (universal links / app links) і посилання на магазини.
 * Усе налаштовується змінними середовища на VPS (див. docs/APP_LINKS.md); без них функції тихо вимикаються.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://sviydlyasvoih.com.ua').replace(/\/$/, '');
export const ANDROID_PACKAGE = 'com.sviy_dlya_svoih.android';
export const IOS_BUNDLE_ID = 'com.sviy-dlya-svoih.ios';
/** Публічні значення (не секрет): потрапляють у /.well-known/* при кожному деплої. Env (APPLE_TEAM_ID, ANDROID_CERT_SHA256) доповнює/перекриває. */
export const DEFAULT_APPLE_TEAM_ID = '957LXSXH3D';
/** Ключ завантаження (release-keystore.jks). Відбиток ключа підпису Play App Signing додайте через ANDROID_CERT_SHA256. */
export const DEFAULT_ANDROID_CERT_SHA256 = ['F9:5B:4F:18:83:1D:19:C3:4B:3D:F6:F3:55:8A:B5:A3:40:94:62:E0:40:F1:CC:8A:6D:C2:C7:CE:E6:9B:2C:44'];

export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
/** https://apps.apple.com/app/id<число> — додайте в .env після публікації в App Store */
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || '';

/** Адреси, які мають відкриватися в застосунку (узгоджено з AndroidManifest і apple-app-site-association). */
export const APP_PATH_PREFIXES = ['/feed/', '/video', '/profile/', '/listings/', '/clubs/', '/companies/', '/invite/'];

export function isAppPath(pathname: string): boolean {
  return APP_PATH_PREFIXES.some((p) => pathname === p.replace(/\/$/, '') || pathname.startsWith(p));
}

/** Chrome на Android: відкриває застосунок, а якщо його немає — веде в Google Play. */
export function androidIntentUrl(pathAndQuery: string): string {
  const host = SITE_URL.replace(/^https?:\/\//, '');
  const fallback = encodeURIComponent(PLAY_STORE_URL);
  return `intent://${host}${pathAndQuery}#Intent;scheme=https;package=${ANDROID_PACKAGE};S.browser_fallback_url=${fallback};end`;
}
