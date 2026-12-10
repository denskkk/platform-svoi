'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const SECTIONS: Array<{ id: string; icon: string; count: number }> = [
  { id: 'contacts', icon: '🔒', count: 3 },
  { id: 'content', icon: '🎬', count: 3 },
  { id: 'place', icon: '📍', count: 3 },
  { id: 'deals', icon: '🤝', count: 3 },
  { id: 'check', icon: '✅', count: 4 },
];

/** Правила ведення бізнес-кабінету: відкриті для всіх, у т.ч. до подання заявки. */
export default function BusinessRulesPage() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div className="mx-auto max-w-xl px-3 pb-24 pt-3">
      <button type="button" onClick={() => router.back()} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-neutral-700">
        <ArrowLeft className="h-4 w-4" /> {t('business.rules.back')}
      </button>
      <h1 className="text-2xl font-extrabold text-neutral-900">{t('business.rules.title')}</h1>
      <p className="mt-1 text-sm text-neutral-600">{t('business.rules.intro')}</p>
      <div className="mt-4 space-y-3">
        {SECTIONS.map((s) => (
          <section key={s.id} className="rounded-2xl border border-neutral-200/70 bg-white p-4">
            <h2 className="text-base font-extrabold text-neutral-900"><span aria-hidden>{s.icon}</span> {t(`business.rules.sections.${s.id}.title`)}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-neutral-800">
              {Array.from({ length: s.count }, (_, i) => <li key={i}>{t(`business.rules.sections.${s.id}.b${i + 1}`)}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-4 rounded-2xl border-2 border-primary-400 bg-primary-50 p-4">
        <p className="text-sm font-semibold text-neutral-900">{t('business.rules.editHint')}</p>
        <Link href="/profile/edit-business" className="mt-2 inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2 text-sm font-extrabold text-neutral-900">
          <Pencil className="h-4 w-4" /> {t('business.rules.editBtn')}
        </Link>
      </div>
    </div>
  );
}
