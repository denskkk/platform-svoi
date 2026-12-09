'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Flame } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { authHeaders } from '@/lib/feedClient';

/** Строка над лентой: «У тренді» + самые частые #теги недели. Нет тегов — строка не показывается. */
export function TrendingStrip() {
  const { t } = useI18n();
  const [tags, setTags] = useState<{ tag: string; count: number }[]>([]);
  useEffect(() => {
    let alive = true;
    fetch('/api/trending?tagsOnly=1', { credentials: 'include', headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d && Array.isArray(d.tags)) setTags(d.tags); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (tags.length === 0) return null;
  return (
    <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={t('feed.trending.title')}>
      <Link href="/trending" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-500 px-3.5 py-1.5 text-[13px] font-semibold text-neutral-900 active:scale-95">
        <Flame className="h-4 w-4" /> {t('feed.trending.title')}
      </Link>
      {tags.map((x) => (
        <Link key={x.tag} href={`/search?q=${encodeURIComponent(x.tag)}&type=posts`} className="inline-flex shrink-0 items-center rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-primary-700 shadow-[0_1px_2px_rgba(0,0,0,0.12)] active:scale-95">
          {x.tag}
        </Link>
      ))}
    </div>
  );
}
