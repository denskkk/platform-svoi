'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Building2, Images, PenSquare, Radio, Sparkles, X } from 'lucide-react'
import { readStoredUser } from '@/lib/feedClient'
import { useI18n } from '@/i18n/client'
import { useToast } from '@/components/ui/Toast'

type Kind = 'media' | 'text' | 'story' | 'live'

/** Нижня шторка кнопки «+»: фото й відео (карусель), історія, текст, прямий ефір (скоро). */
export function CreateSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname() || '/'
  const toast = useToast()

  const isBusiness = String((readStoredUser() as any)?.accountType || '').startsWith('business')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const choose = (kind: Kind) => {
    if (kind === 'live') { toast.info(t('cabinet.create.liveSoon')); onClose(); return }
    // Усе створення — у повноекранній студії (допис із фото й відео, історія, текст), як у TikTok / Instagram
    window.dispatchEvent(new CustomEvent('svoi:create', { detail: { mode: kind === 'media' ? 'post' : kind } }))
    onClose()
  }

  const items: { kind: Kind; icon: typeof PenSquare; label: string; soon?: boolean }[] = [
    { kind: 'media', icon: Images, label: t('cabinet.create.media') },
    { kind: 'story', icon: Sparkles, label: t('cabinet.create.story') },
    { kind: 'text', icon: PenSquare, label: t('cabinet.create.post') },
    { kind: 'live', icon: Radio, label: t('cabinet.create.live'), soon: true },
  ]

  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label={t('cabinet.create.title')}>
      <button type="button" aria-label={t('cabinet.create.close')} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="absolute bottom-0 left-0 right-0 rounded-t-3xl bg-white p-4 pb-[calc(1.25rem+var(--safe-area-inset-bottom,0px))] shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-300" aria-hidden />
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-neutral-900">{t('cabinet.create.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('cabinet.create.close')} className="p-2 rounded-full hover:bg-neutral-100"><X className="w-5 h-5" /></button>
        </div>
        <ul className="grid grid-cols-2 gap-3">
          {items.map(({ kind, icon: Icon, label, soon }) => (
            <li key={kind}>
              <button type="button" onClick={() => choose(kind)} className="relative w-full rounded-2xl bg-[#0b2a6b] text-white py-4 flex flex-col items-center gap-2 active:scale-95 transition">
                <Icon className="w-7 h-7 text-primary-400" />
                <span className="text-xs font-semibold px-1 leading-tight">{label}</span>
                {soon && <span className="absolute top-1.5 right-1.5 rounded-full bg-primary-500 text-neutral-900 text-[9px] font-bold uppercase px-1.5 py-0.5">{t('cabinet.shell.soon')}</span>}
              </button>
            </li>
          ))}
        </ul>
        {isBusiness && (
          <button type="button" onClick={() => { router.push('/business/ad'); onClose() }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary-500 py-3.5 font-extrabold text-neutral-900 active:scale-95 transition">
            <Building2 className="w-5 h-5" />{t('cabinet.create.listing')}
          </button>
        )}
      </div>
    </div>
  )
}
