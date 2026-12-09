'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Trash2, Bookmark, Building2, Clapperboard, Heart, MessageCircle, Play, Plus, Check, Share2, Volume2, VolumeX, X } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { PostComments } from '@/components/feed/PostComments';
import { RichText } from '@/components/feed/RichText';
import { ReportButton } from '@/components/ui/ReportButton';
import { useI18n } from '@/i18n/client';
import { FeedPost, authHeaders, jsonHeaders, readStoredUser } from '@/lib/feedClient';
import { cn } from '@/lib/utils';
import { useGuestGate } from '@/components/ui/GuestGate';
import { nativeShare } from '@/lib/native';
import { thumb } from '@/lib/img';
import { ShareToChatSheet } from '@/components/feed/ShareToChatSheet';
import { isLite } from '@/lib/perf';

const SOUND_KEY = 'svoi_reels_sound';

type Tab = 'all' | 'following' | 'business' | 'live';

/** Рілси «як у TikTok»: повний екран, автозапуск, подвійний тап = лайк, бокова панель дій, коментарі знизу, вкладки «Підписки / Для вас». */
export default function VideoPage() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const me = readStoredUser();
  useEffect(() => { if (!readStoredUser()) router.replace('/'); }, [router]);
  const gate = useGuestGate(!me);
  const guestPages = useRef(0);
  const [tab, setTab] = useState<Tab>('all');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [muted, setMutedState] = useState(true);
  // Звук запоминаем: если человек включил его раньше, при следующем заходе ролики сразу со звуком
  const setMuted = useCallback((v: boolean | ((m: boolean) => boolean)) => {
    setMutedState((m) => {
      const next = typeof v === 'function' ? v(m) : v;
      try { localStorage.setItem(SOUND_KEY, next ? '0' : '1'); } catch { /* ignore */ }
      return next;
    });
  }, []);
  useEffect(() => { try { if (localStorage.getItem(SOUND_KEY) === '1') setMutedState(false); } catch { /* ignore */ } }, []);
  const [commentsFor, setCommentsFor] = useState<FeedPost | null>(null);
  const [chatFor, setChatFor] = useState<FeedPost | null>(null);
  // Керування власним відео: редагувати текст або видалити
  const [manage, setManage] = useState<{ post: FeedPost; mode: 'edit' | 'delete' } | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const loadingRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (next: number | null, scope: Tab) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const qs = new URLSearchParams({ videos: '1', limit: '8', scope });
      // Відкрили рілс із чужого профілю: гортаємо рілси цього автора, починаючи з вибраного
      const sp = new URLSearchParams(window.location.search);
      const fromAuthor = Number(sp.get('author')); const fromPost = Number(sp.get('post'));
      if (fromAuthor > 0 && readStoredUser()) { qs.set('authorId', String(fromAuthor)); qs.set('scope', 'all'); if (!next && fromPost > 0) qs.set('cursor', String(fromPost + 1)); }
      if (next) qs.set('cursor', String(next));
      // Гість бачить публічні рілси (без входу), з обмеженням глибини
      if (!readStoredUser()) { guestPages.current = next ? guestPages.current + 1 : 0; qs.set('page', String(guestPages.current)); }
      const res = await fetch(readStoredUser() ? `/api/feed?${qs}` : `/api/feed/public?${qs}`, { credentials: 'include', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      setPosts((prev) => (next ? [...prev, ...(data.posts as FeedPost[]).filter((p) => !prev.some((x) => x.id === p.id))] : data.posts));
      setCursor(data.nextCursor);
      setDone(!data.nextCursor);
    } catch {
      setDone(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setPosts([]); setDone(false); listRef.current?.scrollTo({ top: 0 });
    // LIVE поки що без стрімінг-сервісу: порожній екран-заглушка, без запитів
    if (tab === 'live') { setLoading(false); return; }
    setLoading(true); load(null, tab);
  }, [tab, load]);

  const patch = useCallback((id: number, fn: (p: FeedPost) => Partial<FeedPost>) => setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...fn(p) } : p))), []);

  const like = useCallback(async (id: number, force?: boolean) => {
    const post = posts.find((p) => p.id === id);
    if (!me) { gate.show(); return; }
    if (!post) return;
    const liked = force ?? !post.viewer.liked;
    if (liked === post.viewer.liked) return;
    patch(id, (p) => ({ likesCount: p.likesCount + (liked ? 1 : -1), viewer: { ...p.viewer, liked } }));
    try {
      const res = await fetch(`/api/posts/${id}/like`, { method: liked ? 'POST' : 'DELETE', credentials: 'include', headers: jsonHeaders() });
      if (!res.ok) throw new Error();
    } catch {
      patch(id, (p) => ({ likesCount: post.likesCount, viewer: { ...p.viewer, liked: post.viewer.liked } }));
    }
  }, [posts, me, patch, gate]);

  const follow = useCallback(async (post: FeedPost) => {
    if (!me || post.viewer.isOwn || post.viewer.following) return;
    const authorId = post.author.id;
    setPosts((prev) => prev.map((p) => (p.author.id === authorId ? { ...p, viewer: { ...p.viewer, following: true } } : p)));
    try {
      const res = await fetch('/api/follows', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ userId: authorId }) });
      if (!res.ok) throw new Error();
      window.dispatchEvent(new CustomEvent('svoi:follow', { detail: { userId: authorId, following: true } }));
    } catch {
      setPosts((prev) => prev.map((p) => (p.author.id === authorId ? { ...p, viewer: { ...p.viewer, following: false } } : p)));
      toast.error(t('feed.toast.actionFailed'));
    }
  }, [me, toast, t]);

  const save = useCallback(async (post: FeedPost) => {
    if (!me) return;
    const was = !!post.viewer.saved;
    patch(post.id, (p) => ({ viewer: { ...p.viewer, saved: !was } }));
    try {
      const res = await fetch(`/api/posts/${post.id}/save`, { method: was ? 'DELETE' : 'POST', credentials: 'include', headers: authHeaders() });
      if (!res.ok) throw new Error();
      toast.success(was ? t('feed.post.unsavedToast') : t('feed.post.savedToast'));
    } catch { patch(post.id, (p) => ({ viewer: { ...p.viewer, saved: was } })); }
  }, [me, patch, toast, t]);

  const share = useCallback(async (post: FeedPost) => {
    const url = `${window.location.origin}/feed/${post.id}`;
    try {
      if (await nativeShare({ title: post.author.name, url })) return;
      await navigator.clipboard.writeText(url);
      toast.success(t('feed.post.linkCopied'));
    } catch { /* скасовано */ }
  }, [toast, t]);

  // Клавіатура на десктопі: стрілки вгору/вниз гортають рілси
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = listRef.current;
      if (!el || commentsFor) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        el.scrollBy({ top: (e.key === 'ArrowDown' ? 1 : -1) * el.clientHeight, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commentsFor]);

  const empty = !loading && posts.length === 0;

  const saveEdit = async () => {
    if (!manage || busy) return;
    const content = draft.trim();
    if (!content && !manage.post.video && manage.post.images.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/posts/${manage.post.id}`, { method: 'PATCH', credentials: 'include', headers: { ...jsonHeaders(), ...authHeaders() }, body: JSON.stringify({ content }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      patch(manage.post.id, () => ({ content: data.post.content, edited: data.post.edited }));
      setManage(null);
    } catch (e: any) {
      toast.error(e?.message || t('feed.toast.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!manage || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/posts/${manage.post.id}`, { method: 'DELETE', credentials: 'include', headers: authHeaders() });
      if (!res.ok) throw new Error();
      const id = manage.post.id;
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setManage(null);
      toast.success(t('feed.toast.deleted'));
    } catch {
      toast.error(t('feed.toast.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div onClickCapture={gate.onClickCapture} className="video-shell fixed inset-x-0 top-0 bottom-[calc(4rem+var(--safe-area-inset-bottom,0px))] z-40 bg-black md:relative md:inset-auto md:z-auto md:h-[calc(100dvh-4rem)]">
      {gate.modal}
      {/* Вкладки зверху */}
      <div data-guest-ok className="absolute top-0 inset-x-0 z-20 flex items-center justify-center gap-4 pr-14 pt-[calc(0.75rem+var(--safe-area-inset-top,0px))] pb-3 bg-gradient-to-b from-black/60 to-transparent pointer-events-none">
        {(['following', 'all', 'business', 'live'] as Tab[]).map((k) => (
          <button key={k} type="button" onClick={() => { if (!me && k === 'following') { gate.show(); return; } setTab(k); }} aria-pressed={tab === k}
            className={cn('pointer-events-auto text-[15px] font-bold drop-shadow transition whitespace-nowrap', tab === k ? 'text-white border-b-2 border-white pb-0.5' : 'text-white/60')}>
            {k === 'all' ? t('cabinet.reels.forYou') : k === 'following' ? t('cabinet.reels.following') : k === 'business' ? t('cabinet.reels.business') : t('cabinet.reels.live')}
          </button>
        ))}
        <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? t('feed.video.unmute') : t('feed.video.mute')}
          className="pointer-events-auto absolute right-3 top-[calc(0.6rem+var(--safe-area-inset-top,0px))] h-9 w-9 rounded-full bg-black/40 text-white flex items-center justify-center">
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {empty ? (
        <div className="h-full flex items-center justify-center px-4 bg-neutral-100">
          <EmptyState icon={Clapperboard} title={tab === 'live' ? t('cabinet.reels.liveSoon') : tab === 'following' ? t('cabinet.reels.emptyFollowing') : t('feed.video.empty')}
            description={tab === 'live' ? t('cabinet.reels.liveSoonHint') : tab === 'following' ? t('cabinet.reels.emptyFollowingHint') : t('feed.video.emptyHint')}
            actionLabel={tab === 'following' || tab === 'live' ? t('cabinet.reels.seeAll') : t('feed.video.add')}
            actionHref={tab === 'following' || tab === 'live' || (typeof document !== 'undefined' && document.querySelector('[data-creator-host]')) ? undefined : '/feed?create=post'} actionOnClick={tab === 'following' || tab === 'live' ? () => setTab('all') : () => window.dispatchEvent(new CustomEvent('svoi:create', { detail: { mode: 'reel' } }))} />
        </div>
      ) : (
        <div ref={listRef} className="mx-auto max-w-md h-full overflow-y-scroll snap-y snap-mandatory scrollbar-none overscroll-contain">
          {posts.map((p, i) => (
            <Reel key={p.id} post={p} muted={muted} active={undefined} signedIn={!!me}
              onUnmute={() => setMuted(false)} onForceMute={() => setMutedState(true)} onLike={like} onFollow={follow} onSave={save} onShare={(p2) => (me ? setChatFor(p2) : share(p2))} onComments={() => setCommentsFor(p)}
              onManage={(mode) => { setDraft(p.content); setManage({ post: p, mode }); }}
              nearEnd={!done && i >= posts.length - 3} onNearEnd={() => cursor && load(cursor, tab)} />
          ))}
          {loading && <div className="h-full snap-start flex items-center justify-center text-white/60 text-sm">…</div>}
        </div>
      )}

      {manage && (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center" role="dialog" aria-modal="true" onClick={() => !busy && setManage(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-4 sm:rounded-3xl space-y-3" onClick={(e) => e.stopPropagation()}>
            {manage.mode === 'edit' ? (
              <>
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={5} maxLength={5000} autoFocus aria-label={t('feed.post.edit')} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setManage(null)} disabled={busy} className="flex-1 rounded-full bg-neutral-100 py-2.5 text-sm font-semibold">{t('feed.post.deleteCancel')}</button>
                  <button type="button" onClick={saveEdit} disabled={busy} className="flex-1 rounded-full bg-primary-500 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{t('feed.post.save')}</button>
                </div>
              </>
            ) : (
              <>
                <p className="text-base font-semibold text-neutral-900">{t('feed.post.deleteConfirm')}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setManage(null)} disabled={busy} className="flex-1 rounded-full bg-neutral-100 py-2.5 text-sm font-semibold">{t('feed.post.deleteCancel')}</button>
                  <button type="button" onClick={doDelete} disabled={busy} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{t('feed.post.delete')}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {chatFor && <ShareToChatSheet url={`${typeof window !== 'undefined' ? window.location.origin : ''}/feed/${chatFor.id}`} onClose={() => setChatFor(null)} onMore={() => share(chatFor)} />}
      {/* Коментарі знизу */}
      {commentsFor && (
        <div className="absolute inset-0 z-30 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={t('cabinet.reels.comments')}>
          <button type="button" className="absolute inset-0 bg-black/50" aria-label={t('cabinet.feedMenu.close')} onClick={() => setCommentsFor(null)} />
          <div className="video-comments relative mx-auto w-full max-w-md max-h-[75%] min-h-[50%] bg-white rounded-t-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200">
              <h2 className="font-bold">{t('cabinet.reels.comments')} · {commentsFor.commentsCount}</h2>
              <button type="button" onClick={() => setCommentsFor(null)} aria-label={t('cabinet.feedMenu.close')} className="h-8 w-8 rounded-full hover:bg-neutral-100 flex items-center justify-center"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
              <PostComments postId={commentsFor.id} canComment={!!me} onCountChange={(d) => { const id = commentsFor.id; patch(id, (p) => ({ commentsCount: Math.max(0, p.commentsCount + d) })); setCommentsFor((c) => (c ? { ...c, commentsCount: Math.max(0, c.commentsCount + d) } : c)); }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ReelProps {
  post: FeedPost; muted: boolean; active?: undefined; signedIn: boolean; nearEnd: boolean;
  onUnmute: () => void; onForceMute: () => void; onLike: (id: number, force?: boolean) => void; onFollow: (p: FeedPost) => void; onSave: (p: FeedPost) => void;
  onShare: (p: FeedPost) => void; onComments: () => void; onNearEnd: () => void; onManage: (mode: 'edit' | 'delete') => void;
}

function Reel({ post, muted, signedIn, nearEnd, onUnmute, onForceMute, onLike, onFollow, onSave, onShare, onComments, onNearEnd, onManage }: ReelProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const vref = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);
  const [paused, setPaused] = useState(false);
  const [burst, setBurst] = useState<{ x: number; y: number; k: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  // Видео держим в памяти только у соседних роликов: на слабых телефонах десятки декодеров = лаги и вылеты
  const [near, setNear] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const visibleRef = useRef(false);
  const userPausedRef = useRef(false);
  const nearEndRef = useRef(onNearEnd);
  nearEndRef.current = onNearEnd;
  // Прапорець «близько до кінця» тримаємо в ref: інакше при дозавантаженні списку ефект нижче перепідписувався б і перезапускав відео з нуля (це й давало ривки)
  const nearEndFlag = useRef(nearEnd);
  nearEndFlag.current = nearEnd;

  // Старт с запасным вариантом: если браузер не даёт играть со звуком без жеста, включаем ролик без звука, а не чёрный экран
  const startPlay = (video: HTMLVideoElement) => {
    video.play().then(() => setPaused(false)).catch(() => {
      if (!mutedRef.current) { onForceMute(); video.muted = true; video.play().then(() => setPaused(false)).catch(() => setPaused(true)); }
      else setPaused(true);
    });
  };

  // Автозапуск, коли рілс займає екран; пауза, коли його прокрутили
  useEffect(() => {
    const el = ref.current, video = vref.current;
    if (!el || !video) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio > 0.65) {
        // Колбэк срабатывает на каждом пороге (0.65 и 1.0): без этой проверки ролик на секунде возвращался в начало и «запускался второй раз»
        if (visibleRef.current) { if (video.paused && !userPausedRef.current) startPlay(video); return; }
        visibleRef.current = true;
        userPausedRef.current = false;
        if (video.currentTime > 0.5) video.currentTime = 0;
        video.preload = 'auto';
        startPlay(video);
        if (nearEndFlag.current) nearEndRef.current();
      } else {
        visibleRef.current = false;
        video.pause();
      }
    }, { threshold: [0, 0.65, 1] });
    io.observe(el);
    // Підвантажуємо відео наперед: поточний рілс і наступний (за екран униз) вантажаться вже зараз, тож старт миттєвий, без «прогрузилось — і потім пішло»
    const root = el.parentElement;
    const pre = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && video.preload !== 'auto' && !isLite()) { video.preload = 'auto'; }
    }, { root, rootMargin: '0px 0px 100% 0px', threshold: 0 });
    pre.observe(el);
    // Ролики дальше чем на два экрана выгружаем из памяти (остаётся постер)
    const keep = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root, rootMargin: '200% 0px 200% 0px', threshold: 0 });
    keep.observe(el);
    // Свернули приложение или вкладку: пауза; вернулись: продолжаем, если ролик на экране
    const onVis = () => {
      if (document.hidden) video.pause();
      else if (visibleRef.current && !userPausedRef.current) startPlay(video);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); pre.disconnect(); keep.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  // Далёкий ролик освобождает память: убираем источник и сбрасываем декодер
  useEffect(() => {
    const v = vref.current;
    if (v && !near) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* ignore */ } }
  }, [near]);

  // Дозавантаження, коли «близько до кінця» стало true вже після показу рілса
  useEffect(() => { if (nearEnd && visibleRef.current) nearEndRef.current(); }, [nearEnd]);

  // Перший рілс: відео могло ще не завантажитись, коли він став видимим — запускаємо, щойно дані готові
  const onLoaded = () => {
    const v = vref.current;
    setBuffering(false);
    if (v && visibleRef.current && v.paused && !userPausedRef.current) startPlay(v);
  };

  const onTime = () => {
    const v = vref.current, bar = barRef.current;
    if (v && bar && v.duration) bar.style.width = `${(v.currentTime / v.duration) * 100}%`;
  };

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    if (now - lastTap.current < 300) {
      // подвійний тап — лайк із серцем
      lastTap.current = 0;
      setBurst({ x: e.clientX - rect.left, y: e.clientY - rect.top, k: now });
      if (!post.viewer.liked) onLike(post.id, true);
      setTimeout(() => setBurst((b) => (b && b.k === now ? null : b)), 800);
      return;
    }
    lastTap.current = now;
    setTimeout(() => {
      if (lastTap.current !== now) return; // це був подвійний тап
      lastTap.current = 0;
      const v = vref.current;
      if (!v) return;
      if (muted) onUnmute(); // перший тап вмикає звук (браузер вимагає жест)
      else if (v.paused) { v.play().catch(() => undefined); setPaused(false); }
      else { userPausedRef.current = true; v.pause(); setPaused(true); }
    }, 300);
  };

  if (!post.video) return null;
  const { author } = post;
  const num = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n));
  const showFollow = !post.viewer.isOwn && !post.viewer.following;

  return (
    <div ref={ref} className="relative h-full snap-start snap-always bg-black overflow-hidden select-none [contain:layout_paint] [transform:translateZ(0)]">
      <video ref={vref} src={near ? post.video.url : undefined} poster={post.video.posterUrl ? thumb(post.video.posterUrl, 720) : undefined} loop playsInline muted={muted} preload="metadata"
        onLoadedData={onLoaded} onTimeUpdate={onTime} onWaiting={() => setBuffering(true)} onPlaying={() => setBuffering(false)} onCanPlay={() => setBuffering(false)}
        className="absolute inset-0 h-full w-full object-contain bg-black" />
      {buffering && !paused && <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"><span className="h-10 w-10 rounded-full border-[3px] border-white/30 border-t-white animate-spin" /></div>}
      {/* Область тапу (пауза / подвійний тап) */}
      <div onClick={onTap} className="absolute inset-0 z-10" aria-hidden />
      {paused && <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"><span className="h-20 w-20 rounded-full bg-black/40 flex items-center justify-center"><Play className="w-10 h-10 text-white fill-white" /></span></div>}
      {burst && <Heart key={burst.k} className="absolute z-10 w-24 h-24 -ml-12 -mt-12 text-red-500 fill-red-500 pointer-events-none animate-ping" style={{ left: burst.x, top: burst.y }} />}

      {/* Права панель */}
      <div className="absolute right-2 bottom-24 z-20 flex flex-col items-center gap-5 text-white">
        <div className="relative">
          <Link href={`/profile/${author.id}`} aria-label={author.name}><UserAvatar src={author.avatarUrl} alt={author.name} fallbackName={author.name} className="w-12 h-12 rounded-full border-2 border-white" /></Link>
          {showFollow && (
            <button type="button" onClick={() => onFollow(post)} aria-label={t('cabinet.reels.follow')} className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-accent-500 text-white flex items-center justify-center shadow"><Plus className="w-4 h-4" /></button>
          )}
          {signedIn && !post.viewer.isOwn && post.viewer.following && (
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-white text-green-600 flex items-center justify-center shadow"><Check className="w-4 h-4" /></span>
          )}
        </div>
        <button type="button" onClick={() => onLike(post.id)} aria-label="like" aria-pressed={post.viewer.liked} className="flex flex-col items-center gap-0.5 drop-shadow">
          <Heart className={cn('w-9 h-9', post.viewer.liked ? 'fill-red-500 text-red-500' : '')} /><span className="text-xs font-semibold">{num(post.likesCount)}</span>
        </button>
        <button type="button" onClick={onComments} aria-label={t('cabinet.reels.comments')} className="flex flex-col items-center gap-0.5 drop-shadow">
          <MessageCircle className="w-9 h-9" /><span className="text-xs font-semibold">{num(post.commentsCount)}</span>
        </button>
        {(
          <button type="button" onClick={() => onSave(post)} aria-label={t('cabinet.reels.save')} aria-pressed={!!post.viewer.saved} className="flex flex-col items-center gap-0.5 drop-shadow">
            <Bookmark className={cn('w-8 h-8', post.viewer.saved ? 'fill-yellow-400 text-yellow-400' : '')} />
          </button>
        )}
        <button type="button" data-guest-ok onClick={() => onShare(post)} aria-label={t('cabinet.reels.share')} className="flex flex-col items-center gap-0.5 drop-shadow">
          <Share2 className="w-8 h-8" />
        </button>
        {signedIn && post.viewer.isOwn && (
          <>
            <button type="button" onClick={() => onManage('edit')} aria-label={t('feed.post.edit')} className="flex flex-col items-center gap-0.5 drop-shadow"><Pencil className="w-7 h-7" /></button>
            <button type="button" onClick={() => onManage('delete')} aria-label={t('feed.post.delete')} className="flex flex-col items-center gap-0.5 drop-shadow"><Trash2 className="w-7 h-7" /></button>
          </>
        )}
        {signedIn && !post.viewer.isOwn && (
          <ReportButton reportedUserId={author.id} contentType="post" contentId={post.id} label={t('feed.post.report')}
            className="flex flex-col items-center gap-0.5 text-white/90 drop-shadow text-[11px] font-semibold" />
        )}
      </div>

      {/* Підпис унизу */}
      <div className="absolute left-0 right-16 bottom-0 z-20 px-3 pb-5 pt-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-white pointer-events-none">
        {author.accountType === 'business' && (
          <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-primary-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-neutral-900"><Building2 className="h-3 w-3" /> {t('feed.post.businessBadge')}</span>
        )}
        <Link href={`/profile/${author.id}`} className="pointer-events-auto block font-bold text-[15px] drop-shadow">@{author.name}</Link>
        {post.content && (
          <p onClick={() => setExpanded((v) => !v)} className={cn('pointer-events-auto mt-1 text-sm leading-snug drop-shadow cursor-pointer', expanded ? '' : 'line-clamp-2')}><RichText text={post.content} /></p>
        )}
      </div>
      {/* Прогрес відео */}
      <div className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-white/25"><div ref={barRef} className="h-full w-0 bg-white" /></div>
    </div>
  );
}
