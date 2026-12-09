/**
 * GET  /api/business-applications — мої заявки бізнесу
 * POST /api/business-applications — подати заявку (одна активна заявка на користувача)
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { checkRateLimit } from '@/lib/rateLimit';
import { getProject } from '@/lib/projects';
import { sendBusinessQuestions } from '@/lib/businessQuestions';

export const dynamic = 'force-dynamic';

function serializeApplication(a: any) {
  return {
    id: a.id,
    companyName: a.companyName,
    activity: a.activity,
    legalName: a.legalName ?? null,
    legalForm: a.legalForm ?? null,
    city: a.city,
    contactName: a.contactName,
    phone: a.phone,
    website: a.website,
    description: a.description,
    projectSlug: a.projectSlug,
    status: a.status,
    proposedRewardPercent: a.proposedRewardPercent === null || a.proposedRewardPercent === undefined ? null : Number(a.proposedRewardPercent),
    rejectReason: a.rejectReason,
    country: a.country ?? null,
    address: a.address ?? null,
    workHours: a.workHours ?? null,
    socialLinks: a.socialLinks ?? null,
    offerings: a.offerings ?? null,
    offeredRewardPercent: a.offeredRewardPercent === null || a.offeredRewardPercent === undefined ? null : Number(a.offeredRewardPercent),
    offeredRewardTerms: a.offeredRewardTerms ?? null,
    logoUrl: a.logoUrl ?? null,
    bannerUrl: a.bannerUrl ?? null,
    latitude: a.latitude === null || a.latitude === undefined ? null : Number(a.latitude),
    longitude: a.longitude === null || a.longitude === undefined ? null : Number(a.longitude),
    createdAt: a.createdAt,
  };
}

export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const rows = await prisma.businessApplication.findMany({
      where: { userId: Number(auth.user.userId) },
      orderBy: { id: 'desc' },
      take: 10,
    });
    return NextResponse.json({ applications: rows.map(serializeApplication) });
  } catch (error) {
    console.error('Get business applications error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);

    const limit = checkRateLimit(`bizapp:create:${userId}`, { interval: 24 * 60 * 60 * 1000, maxRequests: 5 });
    if (!limit.allowed) return NextResponse.json({ error: t('api.common.tooManyRequests') }, { status: 429 });

    const body = await request.json().catch(() => ({}));
    const companyName = str(body?.companyName, 150);
    const activity = str(body?.activity, 150);
    // Юридичні дані — лише для нас (публічно показується companyName)
    const legalName = str(body?.legalName, 200) || null;
    const legalForm = str(body?.legalForm, 150) || null;
    const city = str(body?.city, 100);
    const phone = str(body?.phone, 30);
    const description = str(body?.description, 3000);
    const contactName = str(body?.contactName, 100) || null;
    let website = str(body?.website, 255) || null;
    let projectSlug = str(body?.projectSlug, 60) || null;
    const country = str(body?.country, 100) || null;
    const address = str(body?.address, 255) || null;
    const workHours = str(body?.workHours, 255) || null;
    const socialLinks = str(body?.socialLinks, 500) || null;
    const offerings = str(body?.offerings, 1000) || null;
    const offeredRewardTerms = str(body?.offeredRewardTerms, 300) || null;
    // Відсоток — лише пропозиція бізнесу: число 0.5–50 або порожньо (індивідуальні умови в тексті)
    let offeredRewardPercent: number | null = null;
    if (body?.offeredRewardPercent !== undefined && body?.offeredRewardPercent !== null && body?.offeredRewardPercent !== '') {
      const n = Number(body.offeredRewardPercent);
      if (!Number.isFinite(n) || n < 0.5 || n > 50) {
        return NextResponse.json({ error: t('api.businessApplications.percentInvalid') }, { status: 400 });
      }
      offeredRewardPercent = Math.round(n * 100) / 100;
    }

    if (!companyName || !activity || !city || description.length < 20) {
      return NextResponse.json({ error: t('api.businessApplications.fieldsInvalid') }, { status: 400 });
    }
    if (!/^\+?[0-9 ()-]{7,30}$/.test(phone)) {
      return NextResponse.json({ error: t('api.businessApplications.phoneInvalid') }, { status: 400 });
    }
    if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
    if (website && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(website)) {
      return NextResponse.json({ error: t('api.businessApplications.websiteInvalid') }, { status: 400 });
    }
    if (projectSlug && !(await getProject(projectSlug))) projectSlug = null;

    const own = (v: unknown, dir: string) => (typeof v === 'string' && new RegExp(`^/uploads/${dir}/[A-Za-z0-9._-]+\\.(webp|jpg|png)$`).test(v) ? v : null);
    const logoUrl = own(body?.logoUrl, 'logos');
    const bannerUrl = own(body?.bannerUrl, 'banners');
    const coord = (v: unknown, lim: number) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) && Math.abs(n) <= lim ? Math.round(n * 1e6) / 1e6 : null; };
    let latitude = coord(body?.latitude, 90);
    let longitude = coord(body?.longitude, 180);
    if (latitude === null || longitude === null) { latitude = null; longitude = null; }

    // Заявка з папки каталогу: розділ — лише з відомих, категорії/область/охоплення зберігаємо для автоствореної картки
    const FOLDER_SECTIONS = ['consumer_platform_offline', 'consumer_platform_online_ua', 'consumer_platform_online_eu', 'consumer_platform_online_other'];
    const fd = body?.folderData && typeof body.folderData === 'object' ? body.folderData : null;
    const folderData = fd && FOLDER_SECTIONS.includes(fd.section)
      ? { section: fd.section as string, region: str(fd.region, 100), bizCategories: str(fd.bizCategories, 150), coverage: str(fd.coverage, 150) }
      : null;
    const active = folderData ? null : await prisma.businessApplication.findFirst({
      where: { userId, status: { in: ['pending', 'approved'] } },
      select: { id: true },
    });
    if (active) return NextResponse.json({ error: t('api.businessApplications.alreadyExists') }, { status: 409 });

    const created = await prisma.businessApplication.create({
      data: { userId, companyName, legalName, legalForm, activity, city, phone, description, contactName, website, projectSlug, country, address, workHours, socialLinks, offerings, offeredRewardPercent, offeredRewardTerms, logoUrl, bannerUrl, latitude, longitude, ...(folderData ? { folderData } : {}) },
    });
    // Перше повідомлення: заявку прийнято й що буде далі (докладну індивідуальну анкету адміністратор надішле після розгляду)
    try {
      await prisma.notification.create({ data: { userId, type: 'business_received', title: 'Заявку отримано', // i18n-ignore
        message: 'Адміністратор розгляне заявку й надішле вам докладні запитання. Умови співпраці формулюються індивідуально — на основі ваших відповідей.', // i18n-ignore
        relatedEntityType: 'business_application', relatedEntityId: created.id } });
    } catch (e) { console.error('Business application receipt error:', e); }
    await sendBusinessQuestions(userId);
    return NextResponse.json({ application: serializeApplication(created), message: t('api.businessApplications.submitted') }, { status: 201 });
  } catch (error) {
    console.error('Create business application error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
