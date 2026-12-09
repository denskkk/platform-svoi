'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useI18n } from '@/i18n/client';
import { authHeaders } from '@/lib/feedClient';
import { isAppPath, SITE_URL } from '@/lib/appLinks';
import { nativePlatform } from '@/lib/nativeApp';
import { checkAppUpdate, ensurePush, haptic, isNative, maybeAskReview, openExternal, setBadge, watchShake } from '@/lib/native';
import { readStoredUser } from '@/lib/feedClient';
import { sendAppPing } from '@/lib/appPing';
import { bootOk, bootStart } from '@/lib/bootGuard';

/**
 * Запуск нативних можливостей застосунку: посилання з шарингу, кнопка «назад» (Android), клавіатура, статус-бар,
 * число непрочитаних на іконці, нагадування про оновлення, банер «немає інтернету». У браузері нічого не робить.
 * Кожен крок захищений: якщо плагіна в збірці немає, цей крок мовчки пропускається.
 */
export function NativeBoot() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const pushAsked = useRef(false);
  const [offline, setOffline] = useState(false);
  const [oldWv, setOldWv] = useState(false);
  const [update, setUpdate] = useState<{ version?: string; open: () => Promise<void> } | null>(null);

  useEffect(() => {
    if (!isNative()) return;
    const handles: Array<{ remove?: () => unknown } | undefined> = [];
    let cancelled = false;
    const keep = (h: any) => { if (cancelled) { try { h?.remove?.(); } catch { /* ignore */ } } else handles.push(h); };
    const run = (fn: () => Promise<void>) => { fn().catch(() => undefined); };
    // Безопасный режим: после двух оборванных запусков подряд необязательные нативные функции пропускаем (см. bootGuard)
    const safeP = bootStart().catch(() => false);
    safeP.then((safe) => { if (safe) document.documentElement.classList.add('lite'); });
    const aliveTimer = setTimeout(() => { bootOk().catch(() => undefined); }, 10_000);
    const optional = (fn: () => Promise<void>) => run(async () => { if (await safeP) return; await fn(); });

    // Посилання з шарингу (universal/app links) → потрібна сторінка
    run(async () => {
      const { App } = await import('@capacitor/app');
      const host = new URL(SITE_URL).host;
      const go = (raw?: string) => {
        try {
          if (!raw) return;
          const u = new URL(raw);
          if (u.host !== host || !isAppPath(u.pathname)) return;
          router.push(`${u.pathname}${u.search}`);
        } catch { /* ignore */ }
      };
      keep(await App.addListener('appUrlOpen', (e: { url?: string }) => go(e?.url)));
      const launch = await App.getLaunchUrl();
      go(launch?.url);
      // Android: кнопка «назад» — крок назад, а на головних екранах — вихід
      keep(await App.addListener('backButton', () => {
        const root = ['/', '/feed', '/auth/login', '/auth/register'];
        if (root.includes(pathRef.current || '/') || window.history.length <= 1) App.exitApp();
        else window.history.back();
      }));
    });

    // Статус-бар: темний текст на жовтому фоні; без білого спалаху при старті
    run(async () => {
      const sb: any = await import('@capacitor/status-bar');
      await sb.StatusBar.setStyle({ style: sb.Style.Light });
    });
    run(async () => { const sp: any = await import('@capacitor/splash-screen'); await sp.SplashScreen.hide(); });

    // Клавіатура: без «жуйки» над клавіатурою й змінна висоти для верстки
    optional(async () => {
      const { Keyboard } = await import('@capacitor/keyboard');
      await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
      const root = document.documentElement;
      keep(await Keyboard.addListener('keyboardWillShow', (info: { keyboardHeight: number }) => { root.style.setProperty('--keyboard-h', `${info.keyboardHeight}px`); root.classList.add('kb-open'); }));
      keep(await Keyboard.addListener('keyboardWillHide', () => { root.style.setProperty('--keyboard-h', '0px'); root.classList.remove('kb-open'); }));
    });

    // Мережа
    optional(async () => {
      const { Network } = await import('@capacitor/network');
      const st = await Network.getStatus();
      setOffline(!st.connected);
      keep(await Network.addListener('networkStatusChange', (s: { connected: boolean }) => setOffline(!s.connected)));
    });

    // Число на іконці = непрочитані сповіщення + повідомлення
    const syncBadge = async () => {
      if (await safeP) return;
      try {
        const [n, m] = await Promise.all([
          fetch('/api/notifications?countOnly=1', { credentials: 'include', headers: authHeaders(), cache: 'no-store' }),
          fetch('/api/conversations/unread-count', { credentials: 'include', headers: authHeaders(), cache: 'no-store' }),
        ]);
        if (n.status === 401 || m.status === 401) { await setBadge(0); return; }
        const a = n.ok ? Number((await n.json()).unreadCount) || 0 : 0;
        const b = m.ok ? Number((await m.json()).unreadCount) || 0 : 0;
        await setBadge(a + b);
        if (!pushAsked.current) {
          pushAsked.current = true;
          ensurePush((u) => router.push(u), authHeaders);
          // Просимо оцінку лише після кількох запусків і з паузою, щоб не заважати
          try {
            const n = Number(localStorage.getItem('svoi_launches') || 0) + 1;
            localStorage.setItem('svoi_launches', String(n));
            if (n >= 6) setTimeout(() => { maybeAskReview(); }, 45_000);
          } catch { /* ignore */ }
        }
      } catch { /* мережа недоступна */ }
    };
    syncBadge();
    const timer = setInterval(syncBadge, 60_000);
    run(async () => {
      const { App } = await import('@capacitor/app');
      keep(await App.addListener('appStateChange', (s: { isActive: boolean }) => { if (s.isActive) syncBadge(); }));
    });

    // «Струсни — виставити рахунок» (лише для бізнесу й лише якщо людина сама ввімкнула)
    let stopShake: (() => void) | null = null;
    const applyShake = async () => {
      if (await safeP) return;
      if (stopShake) { stopShake(); stopShake = null; }
      let on = false;
      try { on = localStorage.getItem('svoi_shake_invoice') === '1' && readStoredUser()?.accountType === 'business'; } catch { /* ignore */ }
      if (!on || cancelled) return;
      stopShake = await watchShake(() => { haptic('medium'); router.push('/invoices/new'); });
    };
    applyShake();
    window.addEventListener('svoi:shake-changed', applyShake);
    window.addEventListener('auth:changed', applyShake);

    // Раз на добу повідомляємо серверу про збірку (для діагностики: які модулі/WebView реально є в людей)
    const pingTimer = setTimeout(() => { safeP.then((safe) => { if (!safe) sendAppPing(); }); }, 8000);

    // Застарілий WebView (Android) — частa причина збоїв: один раз на добу підказуємо оновити
    optional(async () => {
      if (nativePlatform() !== 'android') return;
      const { Device } = await import('@capacitor/device');
      const major = parseInt(String((await Device.getInfo() as any).webViewVersion || '').split('.')[0], 10);
      if (!major || major >= 110) return;
      const day = new Date().toISOString().slice(0, 10);
      try { if (localStorage.getItem('svoi_wv_warn') === day) return; localStorage.setItem('svoi_wv_warn', day); } catch { /* ignore */ }
      setOldWv(true);
    });

    // Нагадування про нову версію (раз за запуск, із затримкою)
    const upd = setTimeout(async () => { if (await safeP) return; checkAppUpdate().then((r) => { if (r.available) setUpdate({ version: r.version, open: r.open }); }).catch(() => undefined); }, 6000);

    return () => { cancelled = true; if (stopShake) stopShake(); window.removeEventListener('svoi:shake-changed', applyShake); window.removeEventListener('auth:changed', applyShake); clearInterval(timer); clearTimeout(upd); clearTimeout(pingTimer); clearTimeout(aliveTimer); handles.forEach((h) => { try { h?.remove?.(); } catch { /* ignore */ } }); };
  }, [router]);

  return (
    <>
      {offline && (
        <div role="status" className="fixed left-0 right-0 z-[9999] bg-neutral-900 px-3 py-2 text-center text-sm font-semibold text-white" style={{ top: 'var(--safe-area-inset-top, 0px)' }}>
          {t('layout.native.offline')}
        </div>
      )}
      {oldWv && (
        <div className="fixed left-3 right-3 z-[9999] flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xl" style={{ bottom: 'calc(5.5rem + var(--safe-area-inset-bottom, 0px))' }}>
          <p className="flex-1 text-sm font-semibold text-neutral-900">{t('layout.native.webviewOld')}</p>
          <button type="button" onClick={() => { haptic('light'); openExternal('https://play.google.com/store/apps/details?id=com.google.android.webview'); setOldWv(false); }} className="rounded-xl bg-primary-500 px-3 py-2 text-sm font-extrabold text-neutral-900">{t('layout.native.webviewUpdate')}</button>
          <button type="button" onClick={() => setOldWv(false)} className="rounded-xl px-2 py-2 text-sm font-semibold text-neutral-500">{t('layout.native.later')}</button>
        </div>
      )}
      {update && (
        <div className="fixed left-3 right-3 z-[9999] flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xl" style={{ bottom: 'calc(5.5rem + var(--safe-area-inset-bottom, 0px))' }}>
          <p className="flex-1 text-sm font-semibold text-neutral-900">{t('layout.native.updateText', { version: update.version || '' })}</p>
          <button type="button" onClick={() => { haptic('light'); update.open(); }} className="rounded-xl bg-primary-500 px-3 py-2 text-sm font-extrabold text-neutral-900">{t('layout.native.update')}</button>
          <button type="button" onClick={() => setUpdate(null)} className="rounded-xl px-2 py-2 text-sm font-semibold text-neutral-500">{t('layout.native.later')}</button>
        </div>
      )}
    </>
  );
}
