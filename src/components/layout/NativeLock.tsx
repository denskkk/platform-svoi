'use client';

import { useEffect } from 'react';
import { nativePlatform } from '@/lib/nativeApp';
import { applyLite } from '@/lib/perf';

/**
 * У застосунку (оболонка Capacitor) інтерфейс має відчуватись «рідним»: сторінка не тягнеться пальцем, не «пружинить»
 * на краях, не масштабується щипком і не виділяється текст на кнопках. На сайті в браузері нічого не змінюється.
 * Працює лише з веб-коду — нова збірка застосунку не потрібна.
 */
export function NativeLock() {
  useEffect(() => {
    if (nativePlatform() === 'web') return;
    const root = document.documentElement;
    root.classList.add('native-app');
    applyLite();
    const onLite = () => { applyLite(); };
    window.addEventListener('svoi:lite-changed', onLite);
    // Масштаб сторінки щипком вимкнено (фото в стрічці мають власний зум — він працює через JS)
    let meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'viewport'; document.head.appendChild(meta); }
    meta.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', stop);
    document.addEventListener('gesturechange', stop);
    return () => {
      root.classList.remove('native-app', 'lite');
      window.removeEventListener('svoi:lite-changed', onLite);
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('gesturechange', stop);
    };
  }, []);
  return null;
}
