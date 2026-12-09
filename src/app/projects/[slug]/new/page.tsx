'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ListingForm } from '@/components/listings/ListingForm';
import { BusinessRequired } from '@/components/listings/BusinessRequired';
import { PostPicker, type PostPrefill } from '@/components/listings/PostPicker';
import { useI18n } from '@/i18n/client';
import { hasListings } from '@/lib/listingFields';
import { findSection } from '@/lib/projectFolders';
import { jsonHeaders, readStoredUser } from '@/lib/feedClient';

export default function NewListingPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const [ok, setOk] = useState(false);
  const [section, setSection] = useState('');
  const [needBusiness, setNeedBusiness] = useState(false);
  const [prefill, setPrefill] = useState<PostPrefill | null>(null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    const user = readStoredUser();
    const wanted = new URLSearchParams(window.location.search).get('section') || '';
    const back = `/projects/${params.slug}/new${wanted ? `?section=${encodeURIComponent(wanted)}` : ''}`;
    if (!user) { router.replace(`/auth/login?returnUrl=${encodeURIComponent(back)}`); return; }
    if (user.accountType === 'viewer' || !hasListings(params.slug)) { router.replace(`/projects/${params.slug}`); return; }
    const found = findSection(params.slug, wanted);
    setSection(found ? found.id : '');
    setNeedBusiness(!!found?.business && user.accountType !== 'business');
    setOk(true);
    // ?fromPost=<id> — форма відкривається вже заповненою з допису
    const fromPost = Number(new URLSearchParams(window.location.search).get('fromPost'));
    if (Number.isInteger(fromPost) && fromPost > 0) {
      fetch('/api/listings/from-post', { method: 'POST', credentials: 'include', headers: jsonHeaders(), body: JSON.stringify({ postId: fromPost }) })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d?.prefill) { setPrefill(d.prefill); setFormKey((k) => k + 1); } })
        .catch(() => {});
    }
  }, [router, params.slug]);

  if (!ok) return null;

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-6 pt-4 pb-28 md:pb-12 space-y-4">
        <Link href={`/projects/${params.slug}`} className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-primary-700">
          <ArrowLeft className="w-4 h-4" /> {t('listings.common.back')}
        </Link>
        <h1 className="text-2xl font-bold text-neutral-900">{t('listings.form.titleNew')}</h1>
        {needBusiness
          ? <BusinessRequired returnUrl={`/projects/${params.slug}/new?section=${encodeURIComponent(section)}`} />
          : (<>
              <PostPicker onPick={(p) => { setPrefill(p); setFormKey((k) => k + 1); }} />
              <ListingForm key={formKey} slug={params.slug} presetSection={section || undefined} prefill={prefill || undefined} />
            </>)}
      </div>
    </div>
  );
}
