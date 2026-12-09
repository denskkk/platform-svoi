'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { hasListings } from '@/lib/listingFields';
import { sectionLabelKeys, sectionLeaves } from '@/lib/projectFolders';
import { readStoredUser } from '@/lib/feedClient';

interface Project { slug: string; icon: string | null; nameUk: string; nameEn: string; status: string }

/** «Розмістити в проєкті»: обрати проєкт → папку; далі відкривається форма оголошення, уже заповнена з допису. */
export function PostToProjectSheet({ postId, onClose }: { postId: number; onClose: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const isBusiness = readStoredUser()?.accountType === 'business';

  useEffect(() => {
    fetch('/api/projects', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects((d.projects as Project[]).filter((p) => p.status === 'active' && hasListings(p.slug) && sectionLeaves(p.slug).length > 0)))
      .catch(() => setProjects([]));
  }, []);

  const go = (project: string, section: string) => router.push(`/projects/${project}/new?section=${encodeURIComponent(section)}&fromPost=${postId}`);
  const nameOf = (p: Project) => (locale === 'uk' ? p.nameUk : p.nameEn) || p.nameUk;
  const current = projects?.find((p) => p.slug === slug) || null;
  const sections = slug ? sectionLeaves(slug).filter((s) => !s.business || isBusiness) : [];
  const row = 'flex w-full min-w-0 items-center gap-3 rounded-xl bg-neutral-50 px-3 py-3 text-left text-sm font-semibold text-neutral-900 hover:bg-neutral-100';

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-neutral-100 p-3">
          {slug && <button type="button" onClick={() => setSlug(null)} aria-label={t('listings.common.back')} className="rounded-full p-2 hover:bg-neutral-100"><ArrowLeft className="h-5 w-5" /></button>}
          <h2 className="min-w-0 flex-1 truncate text-base font-bold">{current ? nameOf(current) : t('feed.toProject.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('feed.post.menuClose')} className="rounded-full p-2 hover:bg-neutral-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto p-3">
          <p className="mb-3 text-xs text-neutral-600">{slug ? t('feed.toProject.pickFolder') : t('feed.toProject.hint')}</p>
          {projects === null && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-neutral-400" /></div>}
          {!slug && projects && projects.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">{t('feed.toProject.none')}</p>}
          <ul className="space-y-2">
            {!slug && (projects || []).map((p) => (
              <li key={p.slug}><button type="button" onClick={() => setSlug(p.slug)} className={row}><span className="text-xl" aria-hidden>{p.icon}</span><span className="min-w-0 flex-1 break-words">{nameOf(p)}</span><ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" /></button></li>
            ))}
            {slug && sections.map((s) => (
              <li key={s.id}><button type="button" onClick={() => go(slug, s.id)} className={row}><span className="min-w-0 flex-1 break-words">{sectionLabelKeys(slug, s.id).map((k) => t(k)).join(' › ')}</span><ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" /></button></li>
            ))}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  );
}
