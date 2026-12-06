'use client';

import { performLogout } from '@/lib/client-auth';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  MessageSquare, 
  TrendingUp, 
  Activity,
  Shield,
  LogOut,
  RefreshCw,
  Search,
  Filter
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n/client';
import { getCityName } from '@/lib/constants';

interface AdminStats {
  users: {
    total: number;
    active: number;
    recent: any[];
  };
  services: {
    total: number;
  };
  messages: {
    total: number;
  };
}

export default function AdminDashboard() {
  const router = useRouter();
  const { t, locale, formatDate, formatNumber } = useI18n();
  const toast = useToast();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'messages'>('overview');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/auth/login');
      return;
    }

    const user = JSON.parse(storedUser);
    
    // Перевірити чи користувач адміністратор
    if (!user.isAdmin) {
      toast.error(t('admin.dashboard.accessDeniedToast'));
      router.push('/');
      return;
    }

    setCurrentUser(user);
    loadStats();
  }, [router]);

  const loadStats = async () => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch('/api/admin/stats', {
        credentials: 'include'
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (response.status === 401 || response.status === 403) {
          setTimeout(() => router.push('/auth/login'), 2000);
        }
        throw new Error(data.error || t('admin.dashboard.statsError'));
      }

      const data = await response.json();
      setStats(data.stats);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await performLogout('/auth/login');
  };

  if (!currentUser?.isAdmin) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-neutral-900 mb-2">{t('admin.dashboard.accessDenied')}</h1>
          <p className="text-neutral-600">{t('admin.dashboard.adminsOnly')}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-primary-500 animate-spin mx-auto mb-4" />
          <p className="text-neutral-600">{t('admin.dashboard.loadingStats')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={loadStats}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600"
          >
            {t('admin.common.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-primary-50/20 to-neutral-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold text-neutral-900 mb-2 flex items-center gap-3">
                <Shield className="w-8 h-8 sm:w-10 sm:h-10 text-primary-500 shrink-0" />
                {t('admin.dashboard.title')}
              </h1>
              <p className="text-neutral-600">
                {t('admin.dashboard.subtitle')}
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={loadStats}
                className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-neutral-200 rounded-lg hover:border-primary-500 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                {t('admin.common.refresh')}
              </button>
              
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                {t('admin.dashboard.logout')}
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Користувачі */}
          <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-transparent hover:border-blue-500 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <span className="text-sm text-neutral-500">{t('admin.dashboard.cards.users')}</span>
            </div>
            <div className="mb-2">
              <div className="text-3xl font-bold text-neutral-900">
                {stats ? formatNumber(stats.users.total) : undefined}
              </div>
              <div className="text-sm text-neutral-600 mt-1">
                {t('admin.dashboard.cards.active', { count: stats ? formatNumber(stats.users.active) : '' })}
              </div>
            </div>
          </div>

          {/* Послуги */}
          <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-transparent hover:border-green-500 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-green-100 rounded-xl">
                <Activity className="w-6 h-6 text-green-600" />
              </div>
              <span className="text-sm text-neutral-500">{t('admin.dashboard.cards.services')}</span>
            </div>
            <div className="text-3xl font-bold text-neutral-900">
              {stats ? formatNumber(stats.services.total) : undefined}
            </div>
          </div>

          {/* Повідомлення */}
          <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-transparent hover:border-purple-500 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-purple-100 rounded-xl">
                <MessageSquare className="w-6 h-6 text-purple-600" />
              </div>
              <span className="text-sm text-neutral-500">{t('admin.dashboard.cards.messages')}</span>
            </div>
            <div className="text-3xl font-bold text-neutral-900">
              {stats ? formatNumber(stats.messages.total) : undefined}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-2xl shadow-lg p-2 mb-6">
          <div className="flex gap-2 overflow-x-auto max-w-full pb-1">
            <button
              onClick={() => setActiveTab('overview')}
              className={`shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all ${
                activeTab === 'overview'
                  ? 'bg-primary-500 text-white shadow-md'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {t('admin.dashboard.tabs.overview')}
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all ${
                activeTab === 'users'
                  ? 'bg-primary-500 text-white shadow-md'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {t('admin.dashboard.tabs.users')}
            </button>
            <button
              onClick={() => setActiveTab('messages')}
              className={`shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all ${
                activeTab === 'messages'
                  ? 'bg-primary-500 text-white shadow-md'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {t('admin.dashboard.tabs.conversations')}
            </button>
            <button
              onClick={() => router.push('/admin/reports')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('admin.dashboard.tabs.reports')}
            </button>
            <button
              onClick={() => router.push('/admin/posts-review')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('admin.postReview.tab')}
            </button>
            <button
              onClick={() => router.push('/admin/suggestions')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('admin.suggestions.title')}
            </button>
            <button
              onClick={() => router.push('/admin/projects')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('projects.admin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/representations')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('projects.rep.admin.title')}
            </button>
            <button
              onClick={() => router.push('/admin/listings')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('listings.admin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/business-applications')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('business.admin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/organization-applications')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('organizations.admin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/deals')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('deals.admin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/partners')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('projects.partnerAdmin.link')}
            </button>
            <button
              onClick={() => router.push('/admin/roles')}
              className="shrink-0 whitespace-nowrap md:flex-1 px-4 py-3 rounded-lg font-medium transition-all text-neutral-600 hover:bg-neutral-100"
            >
              {t('staff.manage.link')}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Нові користувачі */}
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-neutral-900 mb-4">
                  {t('admin.dashboard.recentUsers')}
                </h2>
                <div className="space-y-3">
                  {stats?.users.recent.map((user: any) => (
                    <div key={user.id} className="flex items-center justify-between p-4 bg-neutral-50 rounded-lg hover:bg-neutral-100 transition-colors">
                      <div>
                        <div className="font-medium text-neutral-900">
                          {user.firstName} {user.lastName}
                        </div>
                        <div className="text-sm text-neutral-600">{user.email}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-neutral-600">{user.city ? getCityName(user.city, locale) : user.city}</div>
                        <div className="text-xs text-neutral-500">
                          {formatDate(user.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </>
          )}

          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-neutral-900 mb-4">
                {t('admin.dashboard.usersList')}
              </h2>
              <div className="text-center py-8 text-neutral-600">
                <button 
                  onClick={() => router.push('/admin/users-manage')} 
                  className="text-primary-500 hover:text-primary-600 font-medium"
                >
                  {t('admin.dashboard.goToUsers')}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-neutral-900 mb-4">
                {t('admin.dashboard.conversationsStats')}
              </h2>
              <div className="text-center py-8 text-neutral-600">
                <button 
                  onClick={() => router.push('/admin/messages')} 
                  className="text-primary-500 hover:text-primary-600 font-medium"
                >
                  {t('admin.dashboard.goToConversations')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
