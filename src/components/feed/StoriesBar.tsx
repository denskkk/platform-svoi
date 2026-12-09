'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, Loader2, Plus, Send, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { uploadVideo, waitVideoReady, shrinkImage } from '@/lib/videoClient';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';
import { thumb } from '@/lib/img';
import { isLite } from '@/lib/perf';
import { STORY_BGS } from '@/lib/storyStyle';

interface Story { id: number; mediaType: 'image' | 'video' | 'text'; linkUrl?: string | null; linkLabel?: string | null; durationSec?: number | null; bg?: string | null; mediaUrl: string; posterUrl: string | null; caption: string | null; createdAt: string; seen: boolean; viewsCount?: number }
interface Group { author: { id: number; name: string; avatarUrl: string | null; isVerified: boolean; isOwn: boolean }; hasUnseen: boolean; stories: Story[] }

const IMAGE_MS = 5000;
const TEXT_SEC = 7;
const HOLD_MS = 220;
const REACTIONS = ['❤️', '🔥', '😂', '😮', '😢', '👏'];

/** Стрічка історій над дописами: кружечки авторів, додавання власної (фото або відео) та повноекранний перегляд. */
export function StoriesBar({ me }: { me: { firstName?: string; lastName?: string; avatarUrl?: string | null } | null }) {
  const { t } = useI18n();
  const toast = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [viewer, setViewer] = useState<{ g: number; s: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/stories', { credentials: 'include', headers: authHeaders(), cache: 'no-store' });
      if (res.ok) setGroups((await res.json()).groups || []);
    } catch { /* стрічка без історій */ }
  }, []);
  useEffect(() => { load(); }, [load]);
  // Кнопка «+» у нижньому меню → додати історію (вибір файлу в тому ж жесті користувача)
  useEffect(() => {
    const onPick = () => fileRef.current?.click();
    window.addEventListener('svoi:story-pick', onPick);
    window.addEventListener('svoi:stories-changed', load);
    if (new URLSearchParams(window.location.search).get('create') === 'story') toast.info(t('cabinet.create.storyHint'));
    return () => { window.removeEventListener('svoi:story-pick', onPick); window.removeEventListener('svoi:stories-changed', load); };
  }, []);

  const create = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/stories', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|3gp)$/i.test(file.name)) {
        setBusy(t('feed.stories.uploading'));
        const id = await uploadVideo(file, t, (pct) => setBusy(`${t('feed.stories.uploading')} ${pct}%`));
        setBusy(t('feed.stories.processing'));
        await waitVideoReady(id, t);
        await create({ videoId: id });
      } else {
        setBusy(t('feed.stories.uploading'));
        const form = new FormData();
        form.append('file', await shrinkImage(file));
        form.append('type', 'posts');
        const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', headers: authHeaders(), body: form });
        const upData = await up.json().catch(() => ({}));
        if (!up.ok || !upData.url) throw new Error(upData.error);
        await create({ imageUrl: upData.url });
      }
      toast.success(t('feed.stories.added'));
      await load();
    } catch (e: any) {
      toast.error(e?.message || t('feed.composer.uploadFailed'));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // Студія (камера + галерея) змонтована в нижньому меню; на екранах без неї лишається системний вибір файлу
  const openStudio = () => {
    if (document.querySelector('[data-creator-host]')) window.dispatchEvent(new CustomEvent('svoi:create', { detail: { mode: 'story' } }));
    else fileRef.current?.click();
  };
  const own = groups.find((g) => g.author.isOwn);
  const others = groups.filter((g) => !g.author.isOwn);
  const name = `${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim();
  const open = (g: Group) => {
    const gi = groups.indexOf(g);
    const firstUnseen = g.stories.findIndex((s) => !s.seen);
    setViewer({ g: gi, s: firstUnseen >= 0 ? firstUnseen : 0 });
  };

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <div className="bg-white rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.12)] p-3 flex gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={t('feed.stories.title')}>
        <div className="shrink-0 w-[72px] text-center">
          <div className="relative mx-auto w-16 h-16">
            <button type="button" onClick={() => (own ? open(own) : openStudio())} disabled={!!busy} aria-label={own ? t('feed.stories.mine') : t('feed.stories.add')}
              className={`w-16 h-16 rounded-full p-[2px] ${own ? 'bg-gradient-to-tr from-primary-500 to-accent-500' : 'bg-neutral-200'}`}>
              <UserAvatar src={me?.avatarUrl} alt={name} fallbackName={name || '?'} className="w-full h-full rounded-full border-2 border-white" />
            </button>
            <button type="button" onClick={openStudio} disabled={!!busy} aria-label={t('feed.stories.add')}
              className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-primary-500 text-white border-2 border-white flex items-center justify-center">
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-neutral-600 truncate">{busy || t('feed.stories.you')}</p>
        </div>
        {others.map((g) => (
          <button key={g.author.id} type="button" onClick={() => open(g)} className="shrink-0 w-[72px] text-center">
            <span className={`block mx-auto w-16 h-16 rounded-full p-[2px] ${g.hasUnseen ? 'bg-gradient-to-tr from-primary-500 to-accent-500' : 'bg-neutral-300'}`}>
              <UserAvatar src={g.author.avatarUrl} alt={g.author.name} fallbackName={g.author.name} className="w-full h-full rounded-full border-2 border-white" />
            </span>
            <span className="mt-1 block text-[11px] text-neutral-700 truncate">{g.author.name}</span>
          </button>
        ))}
      </div>
      {viewer && <StoryViewer groups={groups} start={viewer} onClose={() => { setViewer(null); load(); }} onDeleted={load} />}
    </>
  );
}

function StoryViewer({ groups, start, onClose, onDeleted }: { groups: Group[]; start: { g: number; s: number }; onClose: () => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [pos, setPos] = useState(start);
  const [local, setLocal] = useState(groups);
  const [progress, setProgress] = useState(0);
  const [lite, setLite] = useState(false);
  useEffect(() => { setLite(isLite()); }, []);
  const [reply, setReply] = useState('');
  const [viewersOpen, setViewersOpen] = useState(false);
  const [viewers, setViewers] = useState<{ id: number; name: string; avatarUrl: string | null; emoji: string | null }[] | null>(null);
  const [, setPaused] = useState(false);
  const [sending, setSending] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdOn = useRef(false);
  const swallow = useRef(false);
  const touchY = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const group = local[pos.g];
  const story = group?.stories[pos.s];

  const next = useCallback(() => {
    setProgress(0);
    setPos((p) => {
      const g = local[p.g];
      if (p.s + 1 < g.stories.length) return { g: p.g, s: p.s + 1 };
      if (p.g + 1 < local.length) return { g: p.g + 1, s: 0 };
      setTimeout(onClose, 0);
      return p;
    });
  }, [local, onClose]);
  const prev = () => {
    setProgress(0);
    setPos((p) => (p.s > 0 ? { g: p.g, s: p.s - 1 } : p.g > 0 ? { g: p.g - 1, s: 0 } : p));
  };

  // відмітка перегляду
  useEffect(() => {
    if (!story || group.author.isOwn) return;
    fetch(`/api/stories/${story.id}/view`, { method: 'POST', credentials: 'include', headers: authHeaders() }).catch(() => undefined);
  }, [story?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // таймер для фото
  useEffect(() => {
    if (!story || story.mediaType === 'video') return;
    let elapsed = 0;
    const total = (story.durationSec || (story.mediaType === 'text' ? TEXT_SEC : IMAGE_MS / 1000)) * 1000;
    const iv = setInterval(() => {
      if (pausedRef.current) return;
      elapsed += 100;
      const p = elapsed / total;
      if (p >= 1) { clearInterval(iv); next(); } else setProgress(p);
    }, 100);
    return () => clearInterval(iv);
  }, [story?.id, story?.mediaType, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, onClose]);

  // Поки людина пише відповідь, історія стоїть на паузі
  const hold = (on: boolean) => {
    pausedRef.current = on;
    setPaused(on);
    const v = videoRef.current;
    if (v) { if (on) v.pause(); else v.play().catch(() => undefined); }
  };
  useEffect(() => { pausedRef.current = false; setPaused(false); setReply(''); setViewersOpen(false); setViewers(null); }, [story?.id]);

  // Утримання пальця на історії — пауза (як в Instagram); відпустили — далі. Утримання не гортає історію.
  const holdProps = {
    onPointerDown: () => {
      holdTimer.current = setTimeout(() => { holdOn.current = true; hold(true); }, HOLD_MS);
    },
    onPointerUp: () => endHold(),
    onPointerCancel: () => endHold(),
    onPointerLeave: () => endHold(),
  };
  function endHold() {
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; }
    if (holdOn.current) {
      holdOn.current = false; hold(false);
      swallow.current = true; setTimeout(() => { swallow.current = false; }, 80);
    }
  }
  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);

  // Підвантажуємо наступне фото наперед, щоб історії гортались без паузи
  useEffect(() => {
    const g = local[pos.g];
    if (!g) return;
    const nx = g.stories[pos.s + 1] || local[pos.g + 1]?.stories[0];
    if (nx && nx.mediaType === 'image') { const im = new Image(); im.src = thumb(nx.mediaUrl, 1080); }
  }, [pos.g, pos.s, local]);

  // Автор открывает «кто смотрел»: история встаёт на паузу, пока открыт список
  const openViewers = async () => {
    if (!story) return;
    hold(true); setViewersOpen(true); setViewers(null);
    try {
      const res = await fetch(`/api/stories/${story.id}/viewers`, { credentials: 'include', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      setViewers(Array.isArray(data.viewers) ? data.viewers : []);
    } catch { setViewers([]); }
  };
  const closeViewers = () => { setViewersOpen(false); hold(false); };

  // Реакція або відповідь автору — звичайне особисте повідомлення
  const send = async (kind: 'reaction' | 'reply', value: string) => {
    const body = value.trim();
    if (!body || sending || !group) return;
    setSending(true);
    try {
      const text = `${t(kind === 'reaction' ? 'feed.stories.reactionPrefix' : 'feed.stories.replyPrefix')}: ${body}`;
      // Реакція — лише сповіщення автору; відповідь текстом — звичайне особисте повідомлення
      const res = kind === 'reaction' && story
        ? await fetch(`/api/stories/${story.id}/react`, { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ emoji: body }) })
        : await fetch('/api/messages', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ receiverId: group.author.id, text }) });
      if (!res.ok) {
        // Показуємо справжню причину від сервера (обмеження типу акаунта, блокування, ліміт), а не лише «не вдалося»
        const d = await res.json().catch(() => ({}));
        throw new Error(typeof d?.error === 'string' ? d.error : '');
      }
      if (kind === 'reaction') { setFlash(body); setTimeout(() => setFlash(null), 900); } else { setReply(''); toast.success(t('feed.stories.sent')); (document.activeElement as HTMLElement | null)?.blur?.(); hold(false); }
    } catch (e: any) {
      toast.error(e?.message || t('feed.stories.sendFailed'));
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    if (!story) return;
    try {
      const res = await fetch(`/api/stories/${story.id}`, { method: 'DELETE', credentials: 'include', headers: authHeaders() });
      if (!res.ok) throw new Error();
      toast.success(t('feed.stories.deleted'));
      onDeleted();
      onClose();
    } catch {
      toast.error(t('feed.stories.deleteFailed'));
    }
  };

  if (!group || !story) return null;
  return (
    <div style={{ top: 'var(--vv-top, 0px)', height: 'var(--vvh, 100dvh)' }} className="fixed inset-x-0 z-[100] bg-black flex items-center justify-center" role="dialog" aria-modal="true"
      onTouchStart={(e) => { touchY.current = e.touches[0]?.clientY ?? null; }}
      onTouchEnd={(e) => { const y0 = touchY.current; touchY.current = null; const y1 = e.changedTouches[0]?.clientY; if (y0 != null && y1 != null && y1 - y0 > 140 && !viewersOpen) onClose(); }}>
      <div className="relative w-full max-w-md h-full md:h-[92vh] bg-black">
        <div className="absolute top-0 inset-x-0 z-10 p-3 bg-gradient-to-b from-black/60 to-transparent">
          <div className="flex gap-1">
            {group.stories.map((s, i) => (
              <span key={s.id} className="h-0.5 flex-1 rounded bg-white/30 overflow-hidden">
                <span className="block h-full bg-white" style={{ width: i < pos.s ? '100%' : i === pos.s ? `${Math.round(progress * 100)}%` : '0%' }} />
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2 text-white">
            <Link href={`/profile/${group.author.id}`} onClick={onClose} aria-label={t('feed.stories.openProfile')} className="flex items-center gap-2 min-w-0 flex-1">
              <UserAvatar src={group.author.avatarUrl} alt={group.author.name} fallbackName={group.author.name} className="w-8 h-8 rounded-full shrink-0" />
              <span className="font-semibold text-sm truncate">{group.author.name}</span>
            </Link>
            {group.author.isOwn && (
              <>
                <button type="button" onClick={openViewers} aria-label={t('feed.stories.viewers')} className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-xs hover:bg-white/20"><Eye className="w-4 h-4" />{story.viewsCount ?? 0}</button>
                <button type="button" onClick={remove} aria-label={t('feed.stories.delete')} className="p-2 rounded-full hover:bg-white/20"><Trash2 className="w-5 h-5" /></button>
              </>
            )}
            {story.mediaType === 'video' && (
              <button type="button" onClick={() => setMuted((m) => !m)} aria-label={t(muted ? 'feed.stories.unmute' : 'feed.stories.mute')} className="p-2 rounded-full hover:bg-white/20">
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            )}
            <button type="button" onClick={onClose} aria-label={t('feed.stories.close')} className="p-2 rounded-full hover:bg-white/20"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {story.mediaType === 'video' ? (
          <video key={story.id} ref={videoRef} src={story.mediaUrl} poster={story.posterUrl || undefined} autoPlay playsInline muted={muted}
            onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
            onEnded={next} className="w-full h-full object-contain" />
        ) : story.mediaType === 'text' ? (
          <div key={story.id} className="relative flex h-full w-full items-center justify-center p-8" style={{ background: STORY_BGS[story.bg || ''] || STORY_BGS.sunset }}>
            <p className="max-h-full overflow-hidden break-words text-center text-3xl font-extrabold leading-snug text-white drop-shadow">{story.caption}</p>
          </div>
        ) : (
          <div key={story.id} className="relative w-full h-full overflow-hidden">
            {/* Розмите тло з тієї ж картинки: горизонтальні фото не лишають чорних смуг, головне фото завжди ціле й рівне */}
            {/* На слабких телефонах (лёгкий режим) розмите тло не малюємо: повноекранний blur — одна з головних причин гальм */}
            {!lite && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb(story.mediaUrl, 480)} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-60" />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(story.mediaUrl, 1080)} alt="" className="relative w-full h-full object-contain" style={{ imageOrientation: 'from-image' }} />
          </div>
        )}
        {story.caption && story.mediaType !== 'text' && <p className={`absolute inset-x-0 p-4 pb-8 ${group.author.isOwn ? 'bottom-0' : 'bottom-28'} text-white text-sm bg-gradient-to-t from-black/70 to-transparent`}>{story.caption}</p>}
        {story.linkUrl && (
          story.linkUrl.startsWith('/')
            ? <Link href={story.linkUrl} onClick={onClose} className={`absolute left-1/2 z-20 -translate-x-1/2 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-neutral-900 shadow-lg ${group.author.isOwn ? 'bottom-6' : 'bottom-36'}`}><ExternalLink className="h-4 w-4" aria-hidden />{story.linkLabel || t('feed.stories.linkDefault')}</Link>
            : <a href={story.linkUrl} target="_blank" rel="noopener noreferrer" className={`absolute left-1/2 z-20 -translate-x-1/2 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-neutral-900 shadow-lg ${group.author.isOwn ? 'bottom-6' : 'bottom-36'}`}><ExternalLink className="h-4 w-4" aria-hidden />{story.linkLabel || t('feed.stories.linkDefault')}</a>
        )}

        <div {...holdProps} aria-hidden className="absolute left-1/3 top-16 bottom-28 w-1/3" />
        <button type="button" {...holdProps} onClick={() => { if (!swallow.current) prev(); }} aria-label={t('feed.stories.prev')} className="absolute left-0 top-16 bottom-28 w-1/3 flex items-center justify-start pl-2 text-white/0 hover:text-white/80">
          <ChevronLeft className="w-8 h-8" />
        </button>
        <button type="button" {...holdProps} onClick={() => { if (!swallow.current) next(); }} aria-label={t('feed.stories.next')} className="absolute right-0 top-16 bottom-28 w-1/3 flex items-center justify-end pr-2 text-white/0 hover:text-white/80">
          <ChevronRight className="w-8 h-8" />
        </button>

        {flash && <span className="pointer-events-none absolute inset-x-0 bottom-40 z-20 text-center text-7xl animate-bounce" aria-hidden>{flash}</span>}
        {!group.author.isOwn && (
          <div className="absolute inset-x-0 bottom-0 z-20 space-y-2 p-3 pb-[calc(0.75rem+var(--safe-area-inset-bottom,0px))] bg-gradient-to-t from-black/80 to-transparent">
            <div className="flex justify-between px-1" role="group" aria-label={t('feed.stories.react')}>
              {REACTIONS.map((r) => (
                <button key={r} type="button" disabled={sending} onClick={() => send('reaction', r)} aria-label={`${t('feed.stories.react')} ${r}`} className="text-3xl leading-none p-1.5 rounded-full active:scale-125 transition-transform">{r}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); send('reply', reply); }} className="flex items-center gap-2">
              <input value={reply} onChange={(e) => setReply(e.target.value)} onFocus={() => hold(true)} onBlur={() => { if (!reply.trim()) hold(false); }} maxLength={500}
                placeholder={t('feed.stories.replyPlaceholder')} aria-label={t('feed.stories.replyPlaceholder')}
                className="flex-1 min-w-0 rounded-full border border-white/40 bg-black/40 px-4 py-2.5 text-base text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-primary-400" />
              <button type="submit" disabled={sending || !reply.trim()} aria-label={t('feed.stories.send')} className="shrink-0 rounded-full bg-primary-500 p-3 text-neutral-900 disabled:opacity-40"><Send className="w-5 h-5" /></button>
            </form>
          </div>
        )}
        {viewersOpen && (
          <div className="absolute inset-0 z-30 flex items-end bg-black/50" role="dialog" aria-modal="true" aria-label={t('feed.stories.viewers')} onClick={closeViewers}>
            <div className="max-h-[70%] w-full overflow-hidden rounded-t-2xl bg-white text-neutral-900" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
                <h3 className="font-bold">{t('feed.stories.viewers')} · {story?.viewsCount ?? 0}</h3>
                <button type="button" onClick={closeViewers} aria-label={t('feed.stories.close')} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-neutral-100"><X className="h-5 w-5" /></button>
              </div>
              <ul className="max-h-[50vh] overflow-y-auto px-2 py-2 pb-[calc(0.5rem+var(--safe-area-inset-bottom,0px))]">
                {viewers === null && <li className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-neutral-400" /></li>}
                {viewers !== null && viewers.length === 0 && <li className="px-4 py-6 text-center text-sm text-neutral-500">{t('feed.stories.noViewers')}</li>}
                {(viewers || []).map((v) => (
                  <li key={v.id}>
                    <Link href={`/profile/${v.id}`} onClick={onClose} className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-2 hover:bg-neutral-50">
                      <UserAvatar src={v.avatarUrl} alt={v.name} fallbackName={v.name} className="h-10 w-10 shrink-0 rounded-full" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{v.name}</span>
                      {v.emoji && <span className="text-2xl leading-none" aria-hidden>{v.emoji}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
