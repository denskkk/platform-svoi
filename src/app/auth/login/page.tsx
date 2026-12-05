'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveUser, saveToken } from '@/lib/client-auth'
import { getSafeRedirect } from '@/components/ui/AuthGate'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useI18n } from '@/i18n/client'
import { localizedPath } from '@/i18n/routes'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { askConfirm } from '@/components/ui/ConfirmHost'
import { biometricAvailable, biometricLogin, hasSavedLogin, saveLogin } from '@/lib/native'

export default function LoginPage() {
  const router = useRouter()
  const { t, locale } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [bioReady, setBioReady] = useState(false)
  useEffect(() => { hasSavedLogin().then(setBioReady) }, [])

  const handleSubmit = async (e: React.FormEvent, creds?: { email: string; password: string }) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const loginEmail = (creds?.email ?? email).trim()
    const loginPassword = creds?.password ?? password
    try {
      let res: Response
      try {
        res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        })
      } catch {
        throw new Error(t('auth.login.errors.network'))
      }
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        if (data?.error) throw new Error(data.error)
        throw new Error(res.status >= 500
          ? t('auth.login.errors.serverUnavailable')
          : t('auth.login.errors.loginFailed'))
      }
      if (!data?.user) {
        throw new Error(t('auth.login.errors.invalidResponse'))
      }
      // Зберегти користувача та токен для клієнта
      if (data.user) saveUser(data.user)
      if (data.token) saveToken(data.token)
      // Повідомити інші компоненти про зміну авторизації
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('auth:changed'))
      }
      
      // Запропонувати швидкий вхід за Face ID / відбитком (один раз)
      if (!creds && (await biometricAvailable()) && !(await hasSavedLogin())) {
        let declined = false
        try { declined = localStorage.getItem('svoi_bio_declined') === '1' } catch { /* ignore */ }
        if (!declined) {
          if (await askConfirm(t('auth.login.bioAsk'))) await saveLogin(loginEmail, loginPassword)
          else { try { localStorage.setItem('svoi_bio_declined', '1') } catch { /* ignore */ } }
        }
      }

      // Якщо користувач адміністратор - перехід на адмін-панель
      const redirectTo = getSafeRedirect(new URLSearchParams(window.location.search).get('redirect') || new URLSearchParams(window.location.search).get('returnUrl'), '')
      if (data.user?.isAdmin) {
        router.push('/admin')
      } else if (redirectTo) {
        // Повертаємо на сторінку, з якої перекинуло на вхід
        router.push(redirectTo)
      } else {
        // Звичайний користувач - на стрічку (головна сторінка соцмережі)
        router.push('/feed')
      }
    } catch (err: any) {
      setError(err.message || t('auth.login.errors.generic'))
    } finally {
      setLoading(false)
    }
  }

  const bioLogin = async (e: React.MouseEvent) => {
    const c = await biometricLogin(t('auth.login.bioReason'))
    if (c) handleSubmit(e as unknown as React.FormEvent, { email: c.username, password: c.password })
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <LanguageSwitcher className="absolute right-3 top-[calc(0.75rem+var(--safe-area-inset-top,0px))]" />
      <div className="max-w-md w-full space-y-8">
        {/* Логотип */}
        <div className="text-center">
          <Link href={localizedPath('/', locale)} className="inline-flex items-center space-x-2 mb-6">
            <Image src="/logo.png" alt={t('auth.login.logoAlt')} width={48} height={48} className="w-12 h-12 rounded-full" />
            <span className="font-display font-bold text-xl">{t('auth.login.brand')}</span>
          </Link>
          <h2 className="text-3xl font-bold text-neutral-900 mb-2">
            {t('auth.login.welcomeBack')}
          </h2>
          <p className="text-neutral-600">
            {t('auth.login.subtitle')}
          </p>
        </div>

        {/* Форма */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>
            )}
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-neutral-700 mb-2">
              {t('auth.login.emailLabel')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-neutral-400" />
                </div>
                <input
                  id="email"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="example@email.com"
                />
              </div>
            </div>

            {/* Пароль */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-neutral-700 mb-2">
                {t('auth.login.passwordLabel')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-neutral-400" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-neutral-400 hover:text-neutral-600" />
                  ) : (
                    <Eye className="h-5 w-5 text-neutral-400 hover:text-neutral-600" />
                  )}
                </button>
              </div>
            </div>

            {/* Запам'ятати мене */}
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember"
                  type="checkbox"
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-neutral-300 rounded"
                />
                <label htmlFor="remember" className="ml-2 block text-sm text-neutral-700">
                  {t('auth.login.rememberMe')}
                </label>
              </div>
              <Link
                href={localizedPath('/contacts', locale)}
                className="text-sm text-primary-600 hover:text-primary-700"
              >
                {t('auth.login.needHelp')}
              </Link>
            </div>

            {bioReady && (
              <button type="button" onClick={bioLogin} disabled={loading} className="w-full border border-neutral-300 bg-white text-neutral-900 font-semibold py-3 px-4 rounded-lg">
                {t('auth.login.bioButton')}
              </button>
            )}

            {/* Кнопка входу */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-500 hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition-colors"
            >
              {loading ? t('auth.login.submitting') : t('auth.login.submit')}
            </button>
          </form>

          {/* Реєстрація */}
          <div className="mt-6 text-center">
            <p className="text-sm text-neutral-600">
              {t('auth.login.noAccount')}{' '}
              <Link href="/auth/register" className="text-primary-600 hover:text-primary-700 font-medium">
                {t('auth.login.createProfile')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
