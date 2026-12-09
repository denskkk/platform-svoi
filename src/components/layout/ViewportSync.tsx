'use client';

import { useEffect } from 'react';

/**
 * Клавіатура на телефоні не повинна перекривати поле вводу, підпис і кнопку «Опублікувати».
 * Записуємо в :root розмір ВИДИМОЇ частини екрана: --vvh (висота без клавіатури), --vv-top (зсув) і --kb (висота клавіатури).
 * Повноекранні панелі (студія створення) беруть top/height із цих змінних і тому завжди закінчуються над клавіатурою.
 * Додатково: поле, яке отримало фокус, прокручується до центру видимої області.
 */
export function ViewportSync() {
  useEffect(() => {
    const vv = window.visualViewport;
    const vk = (navigator as any).virtualKeyboard as { overlaysContent: boolean; boundingRect: { height: number }; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void } | undefined;
    try { if (vk) vk.overlaysContent = true; } catch { /* ignore */ }
    const root = document.documentElement;
    let raf = 0;
    let base = window.innerHeight; // висота вікна без клавіатури (для Android, де клавіатура ЗМЕНШУЄ вікно)
    const editing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/^(INPUT|TEXTAREA)$/.test(a.tagName) || a.isContentEditable) && (a as HTMLInputElement).type !== 'file'; };
    const apply = () => {
      raf = 0;
      const h = vv ? vv.height : window.innerHeight;
      const top = vv ? vv.offsetTop : 0;
      // Екранна клавіатура, що лише лягає поверх сторінки (VirtualKeyboard API / частина оболонок), екран не зменшує —
      // її висоту беремо з API й віднімаємо від видимої області самі
      const vkb = Math.round(vk && vk.boundingRect ? vk.boundingRect.height : 0);
      const overlayKb = Math.max(0, Math.round(window.innerHeight - h - top), vkb);
      // Android (WebView, adjustResize): клавіатура зменшує саме вікно, тож visualViewport не змінюється й «клавіатури» ніби немає —
      // сторінка піднімалась разом із нижнім меню. Визначаємо це за падінням висоти вікна, поки поле у фокусі.
      if (!editing() && overlayKb < 120) base = window.innerHeight;
      const resizedKb = editing() && overlayKb < 120 && base - window.innerHeight > 120 ? base - window.innerHeight : 0;
      const kb = resizedKb > 0 ? resizedKb : overlayKb;
      const h2 = vkb > 0 && window.innerHeight - h - top < vkb ? window.innerHeight - vkb - top : h;
      root.style.setProperty('--vvh', `${Math.round(h2)}px`);
      root.style.setProperty('--vv-top', `${Math.round(top)}px`);
      // У режимі «вікно зменшилось» додаткових відступів знизу не потрібно: сторінка вже закінчується над клавіатурою
      root.style.setProperty('--kb', `${resizedKb > 0 ? 0 : kb}px`);
      root.dataset.kbMode = resizedKb > 0 ? 'resize' : 'overlay';
      const was = root.dataset.keyboard;
      root.dataset.keyboard = kb > 120 ? 'open' : 'closed';
      // Клавіатура щойно виїхала, а поле вже у фокусі — підкручуємо його в центр видимої частини
      if (kb > 120 && was !== 'open') {
        setTimeout(() => {
          const el = document.activeElement as HTMLElement | null;
          if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ } }
        }, 120);
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
    apply();
    vk?.addEventListener('geometrychange', schedule);
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('orientationchange', () => { base = window.innerHeight; setTimeout(schedule, 300); });
    window.addEventListener('resize', schedule);
    const onOut = () => { setTimeout(schedule, 250); };
    document.addEventListener('focusout', onOut);
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLInputElement).type === 'file') return;
      setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ } }, 350);
    };
    document.addEventListener('focusin', onFocus);
    return () => {
      vk?.removeEventListener('geometrychange', schedule);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusout', onOut);
      document.removeEventListener('focusin', onFocus);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
