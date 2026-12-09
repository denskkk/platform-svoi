import { hasPlugin } from '@/lib/native';

/**
 * Страховка от цикла вылетов при запуске (работает без пересборки). При старте пишем метку, через 10 с «дожили» — стираем.
 * Если метка осталась, прошлый запуск оборвался; два оборванных запуска подряд → «безопасный режим»:
 * необязательные нативные функции (push, бейдж, клавиатура, сеть, проверка обновлений…) пропускаются, включается лёгкий режим.
 * Метка пишется в нативное хранилище (Preferences), т.к. localStorage WebView может не успеть записаться перед сбоем.
 */
const START = 'svoi_boot_start';
const CNT = 'svoi_boot_crashes';
const SAFE_AFTER = 2;
let crashes = 0;

async function get(key: string): Promise<string | null> {
  try {
    if (hasPlugin('Preferences')) {
      const m: any = await import('@capacitor/preferences');
      const r = await m.Preferences.get({ key });
      return r?.value ?? null;
    }
  } catch { /* ignore */ }
  try { return localStorage.getItem(key); } catch { return null; }
}

async function set(key: string, val: string | null): Promise<void> {
  try {
    if (hasPlugin('Preferences')) {
      const m: any = await import('@capacitor/preferences');
      if (val === null) await m.Preferences.remove({ key }); else await m.Preferences.set({ key, value: val });
    }
  } catch { /* ignore */ }
  try { if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val); } catch { /* ignore */ }
}

/** true — включить безопасный режим на этот запуск. */
export async function bootStart(): Promise<boolean> {
  try {
    // Перезагрузка страницы внутри того же сеанса (не новый запуск приложения) не считается
    if (sessionStorage.getItem('svoi_boot_seen')) return sessionStorage.getItem('svoi_safe') === '1';
    sessionStorage.setItem('svoi_boot_seen', '1');
  } catch { /* ignore */ }
  const prev = await get(START);
  let n = Number(await get(CNT)) || 0;
  if (prev) n += 1;
  crashes = n;
  await set(CNT, String(n));
  await set(START, String(Date.now()));
  const safe = n >= SAFE_AFTER;
  if (safe) { try { sessionStorage.setItem('svoi_safe', '1'); } catch { /* ignore */ } }
  return safe;
}

/** Запуск прожил достаточно долго — всё в порядке. */
export async function bootOk(): Promise<void> {
  crashes = 0;
  await set(START, null);
  await set(CNT, '0');
}

export const bootCrashes = (): number => crashes;
