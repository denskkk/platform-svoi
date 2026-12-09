import { nativePlatform } from '@/lib/nativeApp';

/**
 * «Легкий режим» для слабких телефонів: без розмиття, відео не стартують самі, без зайвих анімацій.
 * У застосунку вмикається автоматично, якщо в телефона ≤4 ГБ пам'яті або ≤4 ядер; людина може змінити в Меню → Можливості застосунку.
 */
export const LITE_KEY = 'svoi_lite';

export function isLite(): boolean {
  if (typeof window === 'undefined') return false;
  try { if (sessionStorage.getItem('svoi_safe') === '1') return true; } catch { /* ignore */ }
  try {
    const f = localStorage.getItem(LITE_KEY);
    if (f === '1') return true;
    if (f === '0') return false;
  } catch { /* ignore */ }
  if (nativePlatform() === 'web') return false;
  const n: any = navigator;
  const mem = Number(n.deviceMemory) || 0;
  const cores = Number(n.hardwareConcurrency) || 0;
  return (mem > 0 && mem <= 4) || (cores > 0 && cores <= 4);
}

export function applyLite(): boolean {
  const on = isLite();
  document.documentElement.classList.toggle('lite', on);
  return on;
}
