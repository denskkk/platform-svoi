/**
 * Єдина обгортка над нативними плагінами Capacitor. Правила:
 *  - працює лише всередині застосунку й лише якщо плагін справді є в збірці (стара збірка без плагіна → тихий вихід);
 *  - у браузері нічого не робить (або використовує веб-аналог);
 *  - жодна функція не кидає помилку назовні: нативна «обв'язка» не повинна ламати сторінку.
 * Плагіни підвантажуються динамічно, щоб не збільшувати основний JS.
 */
import { nativePlatform } from '@/lib/nativeApp';

export const isNative = (): boolean => nativePlatform() !== 'web';

/**
 * Плагін є в нативній збірці (а не лише веб-реалізація). Для офіційних плагінів з відомою назвою.
 * Для решти використовуємо isNative(): якщо плагіна в збірці немає, виклик відхиляється — safe() його ковтає.
 */
export function hasPlugin(name: string): boolean {
  try { return isNative() && !!(window as any).Capacitor?.isPluginAvailable?.(name); } catch { return false; }
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try { return await fn(); } catch { return fallback; }
}

/* ---------- Вібрація ---------- */
export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'select';
export async function haptic(kind: HapticKind = 'light'): Promise<void> {
  if (!hasPlugin('Haptics')) return;
  await safe(async () => {
    const m: any = await import('@capacitor/haptics');
    const H = m.Haptics;
    if (kind === 'success') await H.notification({ type: m.NotificationType.Success });
    else if (kind === 'warning') await H.notification({ type: m.NotificationType.Warning });
    else if (kind === 'error') await H.notification({ type: m.NotificationType.Error });
    else if (kind === 'select') await H.selectionChanged();
    else await H.impact({ style: kind === 'heavy' ? m.ImpactStyle.Heavy : kind === 'medium' ? m.ImpactStyle.Medium : m.ImpactStyle.Light });
  }, undefined);
}

/* ---------- Поділитися ---------- */
/** true — зроблено системним меню «Поділитися» (або користувач його закрив); false — треба скопіювати посилання самому. */
export async function nativeShare(opts: { title?: string; text?: string; url: string }): Promise<boolean> {
  if (hasPlugin('Share')) {
    await safe(async () => { const m: any = await import('@capacitor/share'); await m.Share.share({ ...opts, dialogTitle: opts.title }); }, undefined);
    return true;
  }
  try {
    if (typeof navigator !== 'undefined' && (navigator as any).share) { await (navigator as any).share(opts); return true; }
  } catch { return true; /* користувач скасував */ }
  return false;
}

/* ---------- Буфер обміну ---------- */
export async function copyText(text: string): Promise<boolean> {
  if (hasPlugin('Clipboard')) {
    const ok = await safe(async () => { const m: any = await import('@capacitor/clipboard'); await m.Clipboard.write({ string: text }); return true; }, false);
    if (ok) return true;
  }
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/* ---------- Зовнішні посилання ---------- */
export async function openExternal(url: string): Promise<void> {
  if (hasPlugin('Browser')) { await safe(async () => { const m: any = await import('@capacitor/browser'); await m.Browser.open({ url }); }, undefined); return; }
  try { window.open(url, '_blank', 'noopener'); } catch { /* ignore */ }
}

/* ---------- Геолокація ---------- */
export async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  if (hasPlugin('Geolocation')) {
    const p = await safe(async () => {
      const m: any = await import('@capacitor/geolocation');
      const r = await m.Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
      return { lat: Number(r.coords.latitude), lng: Number(r.coords.longitude) };
    }, null);
    if (p) return p;
  }
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition((pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => resolve(null), { enableHighAccuracy: true, timeout: 10000 });
  });
}

/* ---------- Екран не гасне (QR, рахунок) ---------- */
export async function keepAwake(on: boolean): Promise<void> {
  if (!isNative()) return;
  await safe(async () => { const m: any = await import('@capacitor-community/keep-awake'); if (on) await m.KeepAwake.keepAwake(); else await m.KeepAwake.allowSleep(); }, undefined);
}

/* ---------- Число на іконці ---------- */
export async function setBadge(count: number): Promise<void> {
  if (!isNative()) return;
  await safe(async () => {
    const m: any = await import('@capawesome/capacitor-badge');
    const B = m.Badge;
    if (!(await B.isSupported()).isSupported) return;
    if (count > 0) {
      const perm = await B.checkPermissions();
      if (perm.display !== 'granted') { const r = await B.requestPermissions(); if (r.display !== 'granted') return; }
      await B.set({ count });
    } else await B.clear();
  }, undefined);
}

/* ---------- Оновлення застосунку ---------- */
export async function checkAppUpdate(): Promise<{ available: boolean; version?: string; open: () => Promise<void> }> {
  const none: { available: boolean; version?: string; open: () => Promise<void> } = { available: false, open: async () => undefined };
  if (!isNative()) return none;
  return safe<{ available: boolean; version?: string; open: () => Promise<void> }>(async () => {
    const m: any = await import('@capawesome/capacitor-app-update');
    const info = await m.AppUpdate.getAppUpdateInfo();
    const available = info?.updateAvailability === 2; // UPDATE_AVAILABLE
    return { available, version: info?.availableVersionName, open: async () => { await safe(() => m.AppUpdate.openAppStore(), undefined); } };
  }, none);
}

/* ---------- Оцінка застосунку (не частіше за раз на 90 днів) ---------- */
export async function maybeAskReview(): Promise<void> {
  if (!isNative()) return;
  try {
    const KEY = 'svoi_review_asked';
    const last = Number(localStorage.getItem(KEY) || 0);
    if (last && Date.now() - last < 90 * 86400000) return;
    localStorage.setItem(KEY, String(Date.now()));
  } catch { return; }
  await safe(async () => { const m: any = await import('@capacitor-community/in-app-review'); await m.InAppReview.requestReview(); }, undefined);
}

/* ---------- Сканер QR ---------- */
export async function scanQr(): Promise<string | null> {
  if (!isNative()) return null;
  return safe(async () => {
    const m: any = await import('@capacitor/barcode-scanner');
    const r = await m.CapacitorBarcodeScanner.scanBarcode({ hint: m.CapacitorBarcodeScannerTypeHint?.QR_CODE ?? 0 });
    const text = typeof r?.ScanResult === 'string' ? r.ScanResult.trim() : '';
    return text || null;
  }, null);
}

/* ---------- Контакти ---------- */
export interface PhoneContact { name: string; phone: string }
export async function pickContacts(): Promise<PhoneContact[] | null> {
  if (!isNative()) return null;
  return safe(async () => {
    const m: any = await import('@capacitor-community/contacts');
    const C = m.Contacts;
    let perm = await C.checkPermissions();
    if (perm.contacts !== 'granted') perm = await C.requestPermissions();
    if (perm.contacts !== 'granted') return [];
    const res = await C.getContacts({ projection: { name: true, phones: true } });
    const out: PhoneContact[] = [];
    (res?.contacts || []).forEach((c: any) => {
      const phone = c?.phones?.[0]?.number;
      const name = c?.name?.display || [c?.name?.given, c?.name?.family].filter(Boolean).join(' ');
      if (phone && name) out.push({ name: String(name), phone: String(phone) });
    });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }, null);
}

/* ---------- Біометрія (Face ID / відбиток) ---------- */
const BIO_SERVER = 'sviydlyasvoih.com.ua';
export async function biometricAvailable(): Promise<boolean> {
  if (!isNative()) return false;
  return safe(async () => { const m: any = await import('@capgo/capacitor-native-biometric'); return !!(await m.NativeBiometric.isAvailable())?.isAvailable; }, false);
}
export async function saveLogin(username: string, password: string): Promise<boolean> {
  if (!isNative()) return false;
  return safe(async () => { const m: any = await import('@capgo/capacitor-native-biometric'); await m.NativeBiometric.setCredentials({ username, password, server: BIO_SERVER }); return true; }, false);
}
export async function hasSavedLogin(): Promise<boolean> {
  if (!isNative()) return false;
  return safe(async () => { const m: any = await import('@capgo/capacitor-native-biometric'); const c = await m.NativeBiometric.getCredentials({ server: BIO_SERVER }); return !!c?.username; }, false);
}
/** Підтвердження обличчям/відбитком і повернення збережених даних для входу. */
export async function biometricLogin(reason: string): Promise<{ username: string; password: string } | null> {
  if (!isNative()) return null;
  return safe(async () => {
    const m: any = await import('@capgo/capacitor-native-biometric');
    await m.NativeBiometric.verifyIdentity({ reason, title: reason });
    const c = await m.NativeBiometric.getCredentials({ server: BIO_SERVER });
    return c?.username && c?.password ? { username: String(c.username), password: String(c.password) } : null;
  }, null);
}
export async function forgetLogin(): Promise<void> {
  if (!isNative()) return;
  await safe(async () => { const m: any = await import('@capgo/capacitor-native-biometric'); await m.NativeBiometric.deleteCredentials({ server: BIO_SERVER }); }, undefined);
}

/* ---------- Push-сповіщення ---------- */
const PUSH_KEY = 'svoi_push_token';
// Запобіжник: якщо виклик register() колись вбив застосунок (напр., у збірці немає google-services.json),
// ми це бачимо за незнятим прапорцем і на 7 днів перестаємо чіпати push, щоб застосунок не падав у циклі.
const PUSH_GUARD = 'svoi_push_guard';
const PUSH_GUARD_MS = 7 * 24 * 3600 * 1000;
// Прапорець у нативному сховищі (Preferences), бо localStorage WebView може не встигнути записатись перед збоєм.
async function guardGet(): Promise<number> {
  try {
    if (hasPlugin('Preferences')) {
      const m: any = await import('@capacitor/preferences');
      const r = await m.Preferences.get({ key: PUSH_GUARD });
      return Number(r?.value || 0);
    }
    return Number(localStorage.getItem(PUSH_GUARD) || 0);
  } catch { return 0; }
}
async function guardSet(v: number | null): Promise<void> {
  try {
    if (hasPlugin('Preferences')) {
      const m: any = await import('@capacitor/preferences');
      if (v === null) await m.Preferences.remove({ key: PUSH_GUARD });
      else await m.Preferences.set({ key: PUSH_GUARD, value: String(v) });
      return;
    }
    if (v === null) localStorage.removeItem(PUSH_GUARD); else localStorage.setItem(PUSH_GUARD, String(v));
  } catch { /* ignore */ }
}
let pushListening = false;
/**
 * Просить дозвіл (один раз), реєструє пристрій на сервері й вмикає перехід по тапу на сповіщення.
 * Викликати лише коли людина увійшла в акаунт.
 */
export async function ensurePush(onOpen: (url: string) => void, authHeaders: () => Record<string, string>): Promise<void> {
  if (!hasPlugin('PushNotifications')) return;
  const g = await guardGet();
  if (g && Date.now() - g < PUSH_GUARD_MS) return;
  if (g) await guardSet(null);
  await safe(async () => {
    const m: any = await import('@capacitor/push-notifications');
    const P = m.PushNotifications;
    if (!pushListening) {
      pushListening = true;
      await P.addListener('registration', async (t: { value: string }) => {
        try {
          localStorage.setItem(PUSH_KEY, t.value);
          await fetch('/api/push/register', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify({ token: t.value, platform: nativePlatform() }) });
        } catch { /* спробуємо при наступному запуску */ }
      });
      await P.addListener('pushNotificationActionPerformed', (a: any) => {
        const url = a?.notification?.data?.url;
        if (typeof url === 'string' && url.startsWith('/')) onOpen(url);
      });
    }
    let perm = await P.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await P.requestPermissions();
    if (perm.receive === 'granted') {
      await guardSet(Date.now());
      await new Promise((r) => setTimeout(r, 300)); // дати прапорцю записатись на диск до можливого збою
      // Якщо за 6 с застосунок не впав — реєстрація безпечна, знімаємо запобіжник.
      setTimeout(() => { void guardSet(null); }, 6000);
      await P.register();
    }
  }, undefined);
}

/** Прибрати токен цього пристрою з акаунта (при виході). */
export async function dropPushToken(authHeaders: () => Record<string, string>): Promise<void> {
  try {
    const token = localStorage.getItem(PUSH_KEY);
    if (!token) return;
    localStorage.removeItem(PUSH_KEY);
    await fetch('/api/push/register', { method: 'DELETE', credentials: 'include', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify({ token }) });
  } catch { /* ignore */ }
}

/* ---------- «Струсни телефон» ---------- */
/** Дозвіл на датчики руху (iOS просить його лише з жесту користувача). */
export async function enableMotion(): Promise<boolean> {
  try {
    const DME: any = (window as any).DeviceMotionEvent;
    if (DME && typeof DME.requestPermission === 'function') return (await DME.requestPermission()) === 'granted';
    return true;
  } catch { return false; }
}
/** Підписка на струс (два різкі поштовхи за ~0.8 с). Повертає функцію відписки. */
export async function watchShake(onShake: () => void): Promise<() => void> {
  if (!isNative()) return () => undefined;
  return safe(async () => {
    const m: any = await import('@capacitor/motion');
    let last = 0; let spikes: number[] = [];
    const h = await m.Motion.addListener('accel', (e: any) => {
      const a = e?.acceleration || {};
      const g = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
      const now = Date.now();
      if (g < 22) return;
      spikes = spikes.filter((t) => now - t < 800).concat(now);
      if (spikes.length >= 2 && now - last > 2500) { last = now; spikes = []; onShake(); }
    });
    return () => { try { h.remove(); } catch { /* ignore */ } };
  }, () => undefined);
}
