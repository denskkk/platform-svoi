'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { canGoBack } from '@/lib/nav';
import { haptic } from '@/lib/native';

const EDGE = 28;      // px от края экрана, где жест считается «назад»
const TRIGGER = 80;   // px протяжки для срабатывания
const ROOTS = ['/', '/feed', '/auth/login', '/auth/register'];

/**
 * Возврат свайпом от края экрана: от левого края вправо или от правого края влево.
 * Возвращает на предыдущий экран по истории (профиль, чат, поиск…), а не в одну и ту же ленту.
 * На главных экранах и при открытых окнах (фото, диалоги) не срабатывает.
 */
export function SwipeBack() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const [drag, setDrag] = useState<{ side: 'left' | 'right'; p: number } | null>(null);

  useEffect(() => {
    let start: { x: number; y: number; side: 'left' | 'right' } | null = null;
    let dead = false;

    const onStart = (e: TouchEvent) => {
      start = null; dead = false;
      if (e.touches.length !== 1 || ROOTS.includes(pathRef.current || '/')) return;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return;
      const t = e.touches[0];
      const w = window.innerWidth;
      if (t.clientX <= EDGE) start = { x: t.clientX, y: t.clientY, side: 'left' };
      else if (t.clientX >= w - EDGE) start = { x: t.clientX, y: t.clientY, side: 'right' };
    };
    const onMove = (e: TouchEvent) => {
      if (!start || dead) return;
      const t = e.touches[0];
      const dx = start.side === 'left' ? t.clientX - start.x : start.x - t.clientX;
      const dy = Math.abs(t.clientY - start.y);
      if (dy > 40 && dy > dx) { dead = true; setDrag(null); return; } // это вертикальная прокрутка
      if (dx > 8) setDrag({ side: start.side, p: Math.min(1, dx / TRIGGER) });
    };
    const onEnd = (e: TouchEvent) => {
      if (!start || dead) { setDrag(null); return; }
      const t = e.changedTouches[0];
      const dx = start.side === 'left' ? t.clientX - start.x : start.x - t.clientX;
      const side = start.side;
      start = null; setDrag(null);
      if (dx >= TRIGGER) {
        haptic('light');
        if (canGoBack()) router.back(); else router.push('/feed');
      }
      void side;
    };
    const onCancel = () => { start = null; setDrag(null); };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onCancel);
    };
  }, [router]);

  if (!drag) return null;
  const shift = drag.p * 44 - 44;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed top-1/2 z-[9998] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-900/80 text-white shadow-lg"
      style={{ [drag.side]: shift, opacity: drag.p } as React.CSSProperties}
    >
      <ArrowLeft className={`h-5 w-5 ${drag.side === 'right' ? 'rotate-180' : ''}`} />
    </div>
  );
}
