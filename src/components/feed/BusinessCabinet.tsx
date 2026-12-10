'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Camera, ClipboardList, Eye, Heart, Loader2, MapPin, MessageCircle, MoreHorizontal, Pencil, Plus, Receipt, Share2, Star, UserCheck, UserPlus } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { ServiceImage } from '@/components/ui/ServiceImage';
import { ReportButton } from '@/components/ui/ReportButton';
import { BlockButton } from '@/components/feed/BlockButton';
import { ProfilePosts } from '@/components/feed/ProfilePosts';
import { ListingCard } from '@/components/listings/ListingCard';
import { PermissionButton } from '@/components/ui/RequirePermission';
import { useI18n } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { authHeaders, jsonHeaders } from '@/lib/feedClient';
import { formatRating } from '@/lib/format';
import { nativeShare } from '@/lib/native';
import { translateCategory, translateOfferType } from '@/lib/translations';
import type { ListingCardData } from '@/components/listings/helpers';

interface Stats { posts: number; followers: number; following: number; isFollowing: boolean; likes?: number }

/**
 * Кабінет бізнесу — як кабінет людини, але без жодних приватних даних: тільки назва, місто, чим займається,
 * опис, дописи/фото/відео, оголошення, лічильники й кнопки «написати / підписатись».
 * Телефон, e-mail, коди, ФОП/ТОВ тут не показуються нікому (власник бачить і редагує їх у «Редагувати»).
 */
export function BusinessCabinet({ profile, isOwn, currentUser, isFavorite, onToggleFavorite, onCoverChanged }: {
  profile: any; isOwn: boolean; currentUser: any; isFavorite: boolean; onToggleFavorite: () => void; onCoverChanged: (url: string) => void;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const userId = Number(profile.id);
  const bi = profile.businessInfo || {};
  const name = String(bi.companyName || `${profile.firstName ?? ''} ${profile.lastName ?? ''}`).trim();
  const logo = bi.logoUrl || profile.avatarUrl;
  const cover = profile.coverUrl || bi.bannerUrl;
  const place = [profile.city || bi.city, profile.region || bi.region].filter(Boolean).join(', ');
  const canWrite = !!currentUser && currentUser.accountType !== 'viewer';
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [section, setSection] = useState<'posts' | 'listings'>('posts');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let off = false;
    fetch(`/api/users/${userId}/social`, { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!off && d) setStats(d); })
      .catch(() => undefined);
    return () => { off = true; };
  }, [userId]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const toggleFollow = async () => {
    if (!stats || busy) return;
    setBusy(true);
    const next = !stats.isFollowing;
    setStats({ ...stats, isFollowing: next, followers: Math.max(0, stats.followers + (next ? 1 : -1)) });
    try {
      const res = next
        ? await fetch('/api/follows', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ userId }) })
        : await fetch(`/api/follows?userId=${userId}`, { method: 'DELETE', credentials: 'include', headers: authHeaders() });
      if (!res.ok) throw new Error();
      window.dispatchEvent(new CustomEvent('svoi:follow', { detail: { userId, following: next } }));
    } catch {
      setStats(stats);
      toast.error(t('feed.toast.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/profile/${userId}`;
    try {
      if (await nativeShare({ title: name, url })) return;
      await navigator.clipboard.writeText(url);
      toast.success(t('profile.cabinet.linkCopied'));
    } catch { /* користувач скасував */ }
  };

  const changeCover = async (file: File | undefined) => {
    if (!file || coverBusy) return;
    setCoverBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('type', 'banners');
      const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', headers: authHeaders(), body: fd });
      const ud = await up.json().catch(() => ({}));
      if (!up.ok || !ud.url) throw new Error(ud.error);
      const res = await fetch(`/api/profile/${userId}`, { method: 'PUT', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ coverUrl: ud.url }) });
      if (!res.ok) throw new Error();
      onCoverChanged(ud.url);
    } catch (err: any) {
      toast.error(err?.message || t('profile.view.cover.failed'));
    } finally {
      setCoverBusy(false);
    }
  };

  const counters = [
    { label: t('feed.profile.stats.posts'), value: stats?.posts ?? 0, href: '' },
    { label: t('feed.profile.stats.following'), value: stats?.following ?? 0, href: `/friends?tab=following${isOwn ? '' : `&userId=${userId}`}` },
    { label: t('feed.profile.stats.followers'), value: stats?.followers ?? 0, href: `/friends?tab=followers${isOwn ? '' : `&userId=${userId}`}` },
    { label: t('feed.profile.stats.likes'), value: stats?.likes ?? 0, href: '' },
  ];

  const chips = [
    bi.businessCategory ? translateCategory(bi.businessCategory, locale) : '',
    bi.offerType ? translateOfferType(bi.offerType, locale) : '',
  ].filter(Boolean);

  const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-95';

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl bg-white shadow-md">
        <div className="relative h-24 sm:h-36 bg-gradient-to-br from-primary-300 via-primary-200 to-accent-200">
          {cover && <ServiceImage src={cover} alt="" className="h-full w-full object-cover" />}
        </div>

        <div className="px-4 pb-5 sm:px-6">
          <div className="relative z-10 -mt-12 flex items-end justify-between gap-3">
            <UserAvatar src={logo} alt={name} fallbackName={name} className="relative z-10 h-24 w-24 shrink-0 rounded-full ring-4 ring-white shadow-md" />
            <div className="flex items-center gap-2 pb-1">
              <button type="button" onClick={share} aria-label={t('profile.cabinet.share')} className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200">
                <Share2 className="h-[18px] w-[18px]" />
              </button>
              {!isOwn && (
                <div ref={menuRef} className="relative">
                  <button type="button" onClick={() => setMenu((v) => !v)} aria-label={t('profile.cabinet.more')} aria-expanded={menu} className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200">
                    <MoreHorizontal className="h-5 w-5" />
                  </button>
                  {menu && (
                    <div className="absolute right-0 top-12 z-20 w-56 space-y-1 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl">
                      <PermissionButton permission="ADD_TO_FAVORITES" onClick={() => { onToggleFavorite(); setMenu(false); }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-800 hover:bg-neutral-50">
                        <Heart className={cn('h-4 w-4', isFavorite && 'fill-current text-red-500')} />
                        {isFavorite ? t('profile.cabinet.unfavorite') : t('profile.cabinet.favorite')}
                      </PermissionButton>
                      <ReportButton reportedUserId={profile.id} contentType="user" label={t('profile.view.actions.report')}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-800 hover:bg-neutral-50" />
                      <BlockButton userId={profile.id} onBlocked={() => router.push('/feed')} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 min-w-0">
            <h1 className="flex items-center gap-1.5 break-words text-2xl font-extrabold leading-tight text-neutral-900 sm:text-3xl">
              <span className="min-w-0 break-words">{name}</span>
              {profile.isVerified && <BadgeCheck className="h-6 w-6 shrink-0 text-accent-500" aria-hidden />}
            </h1>
            {place && <p className="mt-1 inline-flex items-center gap-1 text-sm text-neutral-500"><MapPin className="h-4 w-4" />{place}</p>}
            {Number(profile.totalReviews) > 0 && (
              <p className="mt-1 inline-flex items-center gap-1 text-sm text-neutral-600">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <b className="text-neutral-900">{formatRating(profile.avgRating, 1)}</b>
                <span className="text-neutral-400">·</span>
                {t('profile.view.header.reviewsCount', { count: profile.totalReviews })}
              </p>
            )}
          </div>

          {chips.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {chips.map((c) => <li key={c} className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800">{c}</li>)}
            </ul>
          )}
          {bi.description && <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-neutral-800">{bi.description}</p>}

          <dl className="mt-4 grid grid-cols-4 divide-x divide-neutral-200 rounded-xl bg-neutral-50 py-3 text-center">
            {counters.map((c) => {
              const inner = (<><dd className="text-lg font-bold leading-none text-neutral-900 sm:text-xl">{c.value}</dd><dt className="mt-1 text-[11px] text-neutral-500 sm:text-xs">{c.label}</dt></>);
              return c.href
                ? <Link key={c.label} href={c.href} className="block rounded-lg px-1 transition hover:bg-neutral-100 active:bg-neutral-200">{inner}</Link>
                : <div key={c.label} className="px-1">{inner}</div>;
            })}
          </dl>

          <div className="mt-5 flex flex-wrap gap-2">
            {isOwn ? (
              <>
                <Link href="/profile/edit-business" className={cn(btn, 'flex-1 bg-primary-500 text-neutral-900 hover:bg-primary-600')}><Pencil className="h-4 w-4" />{t('profile.cabinet.editProfile')}</Link>
                <Link href="/business/ad" className={cn(btn, 'flex-1 bg-neutral-900 text-white hover:bg-neutral-800')}><Plus className="h-4 w-4" />{t('business.ad.menu')}</Link>
                <label className={cn(btn, 'cursor-pointer bg-neutral-100 px-3 text-neutral-700 hover:bg-neutral-200')} title={t('profile.view.cover.change')}>
                  <input type="file" accept="image/*" hidden onChange={(e) => { changeCover(e.target.files?.[0]); e.target.value = ''; }} />
                  {coverBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                </label>
                <Link href="/menu/viewers" aria-label={t('feed.profile.viewers')} className={cn(btn, 'bg-neutral-100 px-3 text-neutral-700 hover:bg-neutral-200')}><Eye className="h-4 w-4" /></Link>
              </>
            ) : (
              <>
                {canWrite && (
                  <button type="button" onClick={toggleFollow} disabled={busy || !stats}
                    className={cn(btn, 'flex-1', stats?.isFollowing ? 'bg-neutral-200 text-neutral-800 hover:bg-neutral-300' : 'bg-primary-500 text-white hover:bg-primary-600')}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : stats?.isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    {stats?.isFollowing ? t('feed.post.following') : t('feed.post.follow')}
                  </button>
                )}
                {canWrite && <Link href={`/chat?with=${profile.id}`} className={cn(btn, 'flex-1 bg-neutral-100 text-neutral-800 hover:bg-neutral-200')}><MessageCircle className="h-4 w-4" />{t('profile.view.actions.write')}</Link>}
                {canWrite && <Link href={`/invoices/new?to=${userId}`} className={cn(btn, 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200')}><Receipt className="h-4 w-4" />{t('cabinet.invoices.issueFromProfile')}</Link>}
              </>
            )}
          </div>
        </div>
      </section>

      <div role="tablist" className="grid grid-cols-2 rounded-full border border-neutral-200/70 bg-white p-1 shadow-sm">
        {(['posts', 'listings'] as const).map((k) => (
          <button key={k} role="tab" type="button" aria-selected={section === k} onClick={() => setSection(k)}
            className={cn('rounded-full py-2 text-sm font-semibold transition', section === k ? 'bg-primary-500 text-neutral-900 shadow' : 'text-neutral-600')}>
            {t(k === 'posts' ? 'business.cabinet.posts' : 'business.cabinet.listings')}
          </button>
        ))}
      </div>

      {section === 'posts' ? <ProfilePosts authorId={userId} /> : <BusinessListings ownerId={userId} isOwn={isOwn} canSave={canWrite} />}
    </div>
  );
}

/** Оголошення бізнесу з усіх проєктів: чужі бачать лише схвалені, власник — усі зі статусами. */
function BusinessListings({ ownerId, isOwn, canSave }: { ownerId: number; isOwn: boolean; canSave: boolean }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ListingCardData[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let off = false;
    const url = isOwn ? '/api/listings/mine' : `/api/listings?all=1&ownerId=${ownerId}&limit=60`;
    fetch(url, { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!off) setItems((d.listings || []) as ListingCardData[]); })
      .catch(() => { if (!off) { setFailed(true); setItems([]); } });
    return () => { off = true; };
  }, [ownerId, isOwn]);

  if (!items) return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-neutral-400" /></div>;
  return (
    <div className="space-y-3">
      {isOwn && (
        <div className="flex flex-wrap gap-2">
          <Link href="/business/ad" className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2.5 text-sm font-extrabold text-neutral-900"><Plus className="h-4 w-4" />{t('business.ad.menu')}</Link>
          <Link href="/my-listings" className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-bold text-neutral-800"><ClipboardList className="h-4 w-4" />{t('business.cabinet.manage')}</Link>
        </div>
      )}
      {failed && <p className="py-6 text-center text-sm text-red-600">{t('business.stats.failed')}</p>}
      {!failed && items.length === 0 && <p className="px-4 py-10 text-center text-sm text-neutral-500">{t(isOwn ? 'business.cabinet.emptyOwn' : 'business.cabinet.empty')}</p>}
      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((l) => (
            <li key={l.id} className="relative">
              <ListingCard listing={l} canSave={canSave && !isOwn} />
              {isOwn && l.status && l.status !== 'approved' && (
                <span className="absolute left-2 top-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 shadow">{t(`listings.status.${l.status}`)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
