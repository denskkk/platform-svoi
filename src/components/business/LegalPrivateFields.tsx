'use client';

import { Lock } from 'lucide-react';
import { useI18n } from '@/i18n/client';

const FORMS = [ // i18n-ignore: назви організаційно-правових форм'ФОП', 'ТОВ', 'ПП', 'Самозайнятий / без реєстрації', 'LLC', 'Pty Ltd', 'GmbH', 'sp. z o.o.', 'SRO', 'Sole trader'];

/**
 * Юридические данные бизнеса (юр. название / ФИО ФОП и форма). Видны только нам и самому бизнесу:
 * публично показывается образное название, по которому нельзя найти компанию вне платформы.
 */
export function LegalPrivateFields({ legalName, legalForm, onChange, inputClass }: {
  legalName: string; legalForm: string; onChange: (field: 'legalName' | 'legalForm', value: string) => void; inputClass?: string;
}) {
  const { t } = useI18n();
  const cls = inputClass || 'w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white';
  return (
    <fieldset className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3 md:col-span-2">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-amber-800"><Lock className="h-4 w-4" /> {t('business.legal.title')}</legend>
      <p className="text-xs text-amber-900/80">{t('business.legal.text')}</p>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">{t('business.legal.name')}</label>
        <input type="text" value={legalName} maxLength={200} onChange={(e) => onChange('legalName', e.target.value)} placeholder={t('business.legal.namePlaceholder')} className={cls} />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">{t('business.legal.form')}</label>
        <input type="text" list="legal-forms" value={legalForm} maxLength={150} onChange={(e) => onChange('legalForm', e.target.value)} placeholder={t('business.legal.formPlaceholder')} className={cls} />
        <datalist id="legal-forms">{FORMS.map((f) => <option key={f} value={f} />)}</datalist>
      </div>
    </fieldset>
  );
}
