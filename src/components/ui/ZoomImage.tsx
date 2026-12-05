'use client';

import { useRef, useState } from 'react';

/**
 * Фото на весь екран із жестами як у галереї телефона: щипок — масштаб, перетягування — переміщення (коли збільшено),
 * подвійний тап — 2.5× і назад. Фото закріплене: при масштабі 1× воно не «їздить» під пальцем.
 */
export function ZoomImage({ src, alt = '' }: { src: string; alt?: string }) {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ d: number; s: number; x: number; y: number; cx: number; cy: number } | null>(null);
  const lastTap = useRef(0);

  const clamp = (s: number, x: number, y: number) => {
    const ns = Math.min(5, Math.max(1, s));
    if (ns === 1) return { s: 1, x: 0, y: 0 };
    const lim = (ns - 1) * 200; // межа зсуву, щоб фото не «втекло» повністю
    return { s: ns, x: Math.max(-lim * 2, Math.min(lim * 2, x)), y: Math.max(-lim * 2, Math.min(lim * 2, y)) };
  };
  const dist = () => { const p = Array.from(pts.current.values()); return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };

  const down = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start.current = { d: dist(), s: t.s, x: t.x, y: t.y, cx: e.clientX, cy: e.clientY };
    if (pts.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) { setT(t.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }); lastTap.current = 0; }
      else lastTap.current = now;
    }
  };
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId) || !start.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size >= 2 && start.current.d > 0) {
      setT(clamp(start.current.s * (dist() / start.current.d), start.current.x, start.current.y));
    } else if (pts.current.size === 1 && start.current.s > 1) {
      setT(clamp(start.current.s, start.current.x + (e.clientX - start.current.cx), start.current.y + (e.clientY - start.current.cy)));
    }
  };
  const up = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    start.current = { d: dist(), s: t.s, x: t.x, y: t.y, cx: e.clientX, cy: e.clientY };
    if (t.s < 1.05) setT({ s: 1, x: 0, y: 0 });
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src} alt={alt} draggable={false}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => setT((p) => clamp(p.s * (e.deltaY < 0 ? 1.15 : 0.87), p.x, p.y))}
      className="max-h-full max-w-full object-contain select-none"
      style={{ touchAction: 'none', transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, transition: pts.current.size ? 'none' : 'transform .15s ease-out', WebkitUserSelect: 'none' }}
    />
  );
}
