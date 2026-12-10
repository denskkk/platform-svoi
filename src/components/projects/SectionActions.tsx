'use client';

import { useEffect, useState } from 'react';
import { readStoredUser } from '@/lib/feedClient';
import { useI18n } from '@/i18n/client';
import { FieldsForm } from './FieldsForm';
import { MyRequests } from './MyRequests';

/**
 * Кнопки-заявки над каталогом розділу («Подати заявку на консультацію», «Приєднатися до команди», «Мої заявки»…).
 * Суфікс «!» в описі папки — форму відкрито одразу.
 */
export function SectionActions({ projectSlug, acts, label, section }: { projectSlug: string; acts: string[]; label: string; section?: string }) {
  const { t } = useI18n();
  // Бізнес-акаунт уже має кабінет: заявка «мій бізнес офлайн/онлайн» йому не потрібна (оголошення — кнопка «Подати оголошення»)
  const [isBiz, setIsBiz] = useState(false);
  useEffect(() => { setIsBiz(!!readStoredUser()?.accountType?.startsWith('business')); }, []);
  const ids = Array.from(new Set(acts.map((a) => a.replace('!', '')))).filter((id) => !(isBiz && (id === 'bizOfflineApply' || id === 'bizOnlineApply')));
  const [open, setOpen] = useState<string | null>(ids.find((id) => acts.includes(`${id}!`)) ?? null);
  const btn = 'rounded-xl px-3 py-2.5 text-sm font-semibold text-center transition active:scale-95';
  if (ids.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {ids.map((id) => (
          <button key={id} type="button" onClick={() => setOpen(open === id ? null : id)} aria-pressed={open === id}
            className={`${btn} ${open === id ? 'bg-primary-500 text-white' : 'bg-white text-neutral-900 shadow-sm hover:shadow-md'}`}>
            {t(`projects.f.${id}.title`)}
          </button>
        ))}
      </div>
      {open === 'mine' && <MyRequests projectSlug={projectSlug} />}
      {open && open !== 'mine' && (
        <div className="space-y-2">
          <FieldsForm key={open} projectSlug={projectSlug} formId={open} label={label} section={section} onSent={() => setOpen(null)} />
        </div>
      )}
    </div>
  );
}
