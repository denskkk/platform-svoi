'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Search } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { hasListings } from '@/lib/listingFields';
import { sectionLabelKeys, sectionLeaves } from '@/lib/projectFolders';
import { authHeaders, readStoredUser } from '@/lib/feedClient';

interface Project { slug: string; icon: string | null; nameUk: string; nameEn: string }

/** Вибір проєкту й розділу для оголошення бізнесу: далі відкривається звичайна форма оголошення (фото, опис, модерація). */
export default function BusinessAdPage() {
  const router = useRouter();
  const [onlySlug, setOnlySlug] = useState('');
  useEffect(() => { setOnlySlug(new URLSearchParams(window.location.search).get('project') || ''); }, []);
  const { t, locale } = useI18n();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    const user = readStoredUser();
    if (!user) { router.replace('/auth/login?returnUrl=/business/ad'); return; }
    fetch('/api/projects', { credentials: 'include', headers: authHeaders(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects(d.projects || []))
      .catch(() => setProjects([]));
  }, [router]);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (projects || []).filter((p) => hasListings(p.slug) && (!onlySlug || p.slug === onlySlug)).map((p) => {
      const name = locale === 'en' ? p.nameEn : p.nameUk;
      const items = sectionLeaves(p.slug).map((s) => ({
        id: s.id,
        label: sectionLabelKeys(p.slug, s.id).map((k) => t(k)).join(' › '),
      })).filter((i) => !needle || i.label.toLowerCase().includes(needle) || name.toLowerCase().includes(needle));
      return { slug: p.slug, icon: p.icon, name, items };
    }).filter((g) => g.items.length > 0);
  }, [projects, q, locale, t, onlySlug]);

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-6 pt-4 pb-28 md:pb-12 space-y-4">
        <Link href="/menu" className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-primary-700">
          <ArrowLeft className="w-4 h-4" /> {t('listings.common.back')}
        </Link>
        <h1 className="text-2xl font-bold text-neutral-900">{t('business.ad.title')}</h1>
        <p className="text-sm text-neutral-700">{t('business.ad.lead')}</p>
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('business.ad.search')} aria-label={t('business.ad.search')}
            className="w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary-400" />
        </label>
        {onlySlug && <Link href="/business/ad" className="inline-block rounded-full bg-neutral-200 px-3 py-1 text-xs font-semibold text-neutral-800">{t('business.ad.allProjects')}</Link>}
        {projects === null && <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>}
        {projects !== null && groups.length === 0 && <p className="text-sm text-neutral-500">{t('business.ad.empty')}</p>}
        {groups.map((g) => (
          <section key={g.slug} className="rounded-2xl bg-white p-4 shadow-sm space-y-2">
            <h2 className="font-bold text-neutral-900">{g.icon ? `${g.icon} ` : ''}{g.name}</h2>
            <div className="flex flex-wrap gap-2">
              {g.items.map((i) => (
                <Link key={i.id} href={`/projects/${g.slug}/new?section=${encodeURIComponent(i.id)}`}
                  className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm font-semibold text-neutral-800 hover:border-primary-500 hover:bg-primary-50">{i.label}</Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
