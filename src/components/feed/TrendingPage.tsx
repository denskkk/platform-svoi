'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, ChevronLeft, Flame, Loader2 } from 'lucide-react';
import { PostCard } from '@/components/feed/PostCard';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { useI18n } from '@/i18n/client';
import { FeedPost, authHeaders, readStoredUser } from '@/lib/feedClient';

interface Data { tags: { tag: string; count: number }[]; posts: FeedPost[]; people: { id: number; name: string; avatarUrl: string | null; city: string | null; isVerified: boolean }[] }

/** «У тренді»: популярні теги, гарячі дописи тижня й люди, на яких зараз підписуються. */
export function TrendingPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!readStoredUser()) { router.replace('/'); return; }
    fetch('/api/trending', { credentials: 'include', headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setData({ tags: d.tags || [], posts: d.posts || [], people: d.people || [] }))
      .catch(() => setError(true));
  }, [router]);

  const patchPost = useCallback((id: number, patch: Partial<FeedPost>) => setData((d) => (d ? { ...d, posts: d.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : d)), []);
  const removePost = useCallback((id: number) => setData((d) => (d ? { ...d, posts: d.posts.filter((p) => p.id !== id) } : d)), []);
  const setFollowing = useCallback((authorId: number, following: boolean) => setData((d) => (d ? { ...d, posts: d.posts.map((p) => (p.author.id === authorId ? { ...p, viewer: { ...p.viewer, following } } : p)) } : d)), []);

  const empty = data && data.tags.length === 0 && data.posts.length === 0 && data.people.length === 0;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-3 px-2 pb-28 pt-3 sm:px-4 lg:pb-10">
      <div className="flex items-center gap-2 px-1">
        <Link href="/feed" aria-label={t('feed.trending.back')} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-neutral-100"><ChevronLeft className="h-5 w-5" /></Link>
        <h1 className="flex items-center gap-2 text-xl font-bold text-neutral-900"><Flame className="h-6 w-6 text-primary-600" /> {t('feed.trending.title')}</h1>
      </div>

      {!data && !error && <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-neutral-400" /></div>}
      {error && <p className="py-10 text-center text-sm text-neutral-500">{t('feed.toast.actionFailed')}</p>}
      {empty && <EmptyState icon={Flame} title={t('feed.trending.empty')} description={t('feed.trending.emptyHint')} />}

      {data && data.tags.length > 0 && (
        <section className="rounded-lg bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12)]">
          <h2 className="mb-3 font-bold text-neutral-900">{t('feed.trending.tags')}</h2>
          <ul className="flex flex-wrap gap-2">
            {data.tags.map((x) => (
              <li key={x.tag} className="min-w-0 max-w-full">
                <Link href={`/search?q=${encodeURIComponent(x.tag)}&type=posts`} className="inline-flex max-w-full items-center gap-2 rounded-full bg-neutral-100 px-3 py-1.5 text-sm font-medium text-primary-700 hover:bg-neutral-200">
                  <span className="truncate">{x.tag}</span>
                  <span className="shrink-0 text-xs font-normal text-neutral-500">{t('feed.trending.posts', { count: x.count })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.people.length > 0 && (
        <section className="rounded-lg bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12)]">
          <h2 className="mb-3 font-bold text-neutral-900">{t('feed.trending.people')}</h2>
          <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {data.people.map((p) => (
              <li key={p.id} className="w-28 shrink-0 snap-start">
                <Link href={`/profile/${p.id}`} className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-center hover:bg-neutral-50">
                  <UserAvatar src={p.avatarUrl} alt={p.name} fallbackName={p.name} className="h-16 w-16 rounded-full" />
                  <span className="flex w-full min-w-0 items-center justify-center gap-1 text-sm font-semibold text-neutral-900"><span className="truncate">{p.name}</span>{p.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-accent-500" />}</span>
                  {p.city && <span className="w-full truncate text-xs text-neutral-500">{p.city}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.posts.length > 0 && (
        <section className="space-y-3">
          <h2 className="px-1 font-bold text-neutral-900">{t('feed.trending.hot')}</h2>
          {data.posts.map((post) => (
            <PostCard key={post.id} post={post} canInteract canFollow onChange={patchPost} onFollowChange={setFollowing} onDeleted={removePost} />
          ))}
        </section>
      )}
    </div>
  );
}
