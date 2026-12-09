'use client';

import { thumb } from '@/lib/img';
import { isLite } from '@/lib/perf';
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { FeedMedia } from '@/lib/feedClient';
import { FeedVideo } from '@/components/feed/FeedVideo';

/**
 * Фото одного слайда. Фон за ним — один усереднений колір самого фото (без важкого blur: на слабких Android він гальмував стрічку).
 */
function SlideImage({ url, label, eager, onOpen, onFirstSize }: { url: string; label: string; eager: boolean; onOpen: () => void; onFirstSize?: (w: number, h: number) => void }) {
  const [bg, setBg] = useState<string>('#f5f5f5');
  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const im = e.currentTarget;
    if (onFirstSize && im.naturalWidth && im.naturalHeight) onFirstSize(im.naturalWidth, im.naturalHeight);
    if (isLite()) return;
    try {
      const c = document.createElement('canvas');
      c.width = 1; c.height = 1;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(im, 0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      setBg(`rgb(${d[0]}, ${d[1]}, ${d[2]})`);
    } catch { /* фото з іншого домену без CORS: лишається світло-сірий */ }
  };
  return (
    <button type="button" onClick={onOpen} aria-label={label} className="relative h-full w-full overflow-hidden" style={{ backgroundColor: bg }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb(url, 720)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onContextMenu={(e) => e.preventDefault()} onLoad={onLoad}
        className="h-full w-full object-contain pointer-events-none select-none [-webkit-touch-callout:none]" />
    </button>
  );
}

/**
 * Карусель допису, як в Instagram: фото й відео в одній стрічці зі свайпом, лічильник «2/5» і крапки.
 * Відео саме стартує без звуку, коли його слайд на екрані, і зупиняється, коли ви гортаєте далі (див. FeedVideo).
 */
export function MediaCarousel({ media, onOpenImage }: { media: FeedMedia[]; onOpenImage: (url: string) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Пропорції кадру беремо з першого фото (в межах від 4:5 до 5:4), щоб не було чорних смуг
  const [ratio, setRatio] = useState(4 / 5);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.max(0, Math.min(media.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
  }, [media.length]);

  useEffect(() => { onScroll(); }, [onScroll]);

  const go = (to: number) => {
    const el = ref.current;
    if (!el) return;
    const i = Math.max(0, Math.min(media.length - 1, to));
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="relative mt-3 overflow-hidden bg-neutral-100 select-none" role="group" aria-roledescription="carousel">
      <div
        ref={ref}
        onScroll={onScroll}
        className="flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain [touch-action:pan-x_pan-y] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-h-[75vh]"
        style={{ aspectRatio: String(ratio) }}
      >
        {media.map((m, i) => (
          <div key={`${m.type}-${m.id}`} className="relative w-full h-full shrink-0 snap-center snap-always flex items-center justify-center" aria-label={t('feed.post.carousel.slide', { n: i + 1, total: media.length })}>
            {m.type === 'video' ? (
              <div className="h-full w-full bg-black"><FeedVideo src={m.url} poster={m.posterUrl} className="h-full w-full object-contain" /></div>
            ) : (
              <SlideImage
                url={m.url} label={t('feed.post.openPhoto')} eager={i === 0} onOpen={() => onOpenImage(m.url)}
                onFirstSize={i === 0 ? (w, h) => setRatio(Math.min(1.25, Math.max(0.8, w / h))) : undefined}
              />
            )}
          </div>
        ))}
      </div>

      <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
        {media[index]?.type === 'video' && <Play className="w-3 h-3 fill-white" aria-hidden />}
        {index + 1}/{media.length}
      </span>

      {index > 0 && (
        <button type="button" onClick={() => go(index - 1)} aria-label={t('feed.post.carousel.prev')}
          className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-white/85 text-neutral-900 shadow hover:bg-white">
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}
      {index < media.length - 1 && (
        <button type="button" onClick={() => go(index + 1)} aria-label={t('feed.post.carousel.next')}
          className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-white/85 text-neutral-900 shadow hover:bg-white">
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      <div className="pointer-events-none absolute bottom-2.5 inset-x-0 flex justify-center gap-1.5">
        {media.map((m, i) => (
          <span key={`${m.type}-${m.id}`} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/55')} />
        ))}
      </div>
    </div>
  );
}
