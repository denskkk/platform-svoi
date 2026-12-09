/**
 * POST /api/admin/business-applications/:id/moderate { action: 'approve' | 'reject', reason?, rewardPercent? }
 * rewardPercent — орієнтовна пропозиція (0–50), зберігається як попередня, не як гарантія.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasAdminPermission } from '@/lib/adminAccess';
import { withAuth } from '@/lib/authMiddleware';
import { getApiT } from '@/i18n/server';
import { logAudit } from '@/lib/audit';
import { parseId } from '@/lib/feed';

export const dynamic = 'force-dynamic';

async function handler(request: NextRequest, idParam: string) {
  const t = getApiT(request);
  try {
    const adminId = Number((request as any).user?.userId);
    if (!adminId || !(await hasAdminPermission(adminId, 'business.review'))) return NextResponse.json({ error: t('api.common.adminOnly') }, { status: 403 });

    const id = parseId(idParam);
    const body = await request.json().catch(() => ({}));
    const action = body?.action;
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (action !== 'approve' && action !== 'reject') return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    if (action === 'reject' && !reason) return NextResponse.json({ error: t('api.listings.reasonRequired') }, { status: 400 });

    let percent: number | null = null;
    if (action === 'approve' && body?.rewardPercent !== undefined && body?.rewardPercent !== null && body?.rewardPercent !== '') {
      percent = Number(body.rewardPercent);
      if (!Number.isFinite(percent) || percent < 0 || percent > 50) {
        return NextResponse.json({ error: t('api.businessApplications.percentInvalid') }, { status: 400 });
      }
      percent = Math.round(percent * 100) / 100;
    }

    const row = id ? await prisma.businessApplication.findUnique({ where: { id } }) : null;
    if (!id || !row) return NextResponse.json({ error: t('api.businessApplications.notFound') }, { status: 404 });

    const approve = action === 'approve';
    const updated = await prisma.businessApplication.updateMany({
      where: { id, status: 'pending' },
      data: approve
        ? { status: 'approved', rejectReason: null, proposedRewardPercent: percent, moderatedAt: new Date(), moderatedById: adminId }
        : { status: 'rejected', rejectReason: reason, proposedRewardPercent: null, moderatedAt: new Date(), moderatedById: adminId },
    });
    if (updated.count === 0) return NextResponse.json({ error: t('api.listings.alreadyModerated') }, { status: 409 });

    // Схвалена компанія з’являється в каталозі: створюємо картку бізнесу з даних заявки (існуючу не перезаписуємо)
    if (approve) {
      try {
        const existing = await prisma.businessInfo.findUnique({ where: { userId: row.userId }, select: { id: true } });
        if (existing) {
          await prisma.businessInfo.update({ where: { userId: row.userId }, data: { isApproved: true } });
        } else {
          await prisma.businessInfo.create({
            data: {
              userId: row.userId,
              companyName: row.companyName,
              legalName: (row as any).legalName ?? null,
              legalForm: (row as any).legalForm ?? null,
              businessType: row.activity,
              city: row.city,
              address: row.address,
              workHours: row.workHours,
              description: row.description,
              servicesList: row.offerings,
              logoUrl: row.logoUrl,
              bannerUrl: row.bannerUrl,
              latitude: row.latitude,
              longitude: row.longitude,
              phone: row.phone,
              website: row.website,
              representativeName: row.contactName,
              socialLinks: row.socialLinks ? { other: row.socialLinks } : {},
            },
          });
        }
      } catch (e) {
        console.error('Create business info from application error:', e);
      }
    }

    // Заявка з папки каталогу: після схвалення створюємо запис — так «з'являються» папки країна → область → місто й категорія
    const fd = (row as any).folderData as { section?: string; region?: string; bizCategories?: string; coverage?: string } | null;
    if (approve && fd?.section) {
      try {
        const online = fd.section !== 'consumer_platform_offline';
        await prisma.listing.create({
          data: {
            projectSlug: row.projectSlug || 'consumer-platform',
            ownerId: row.userId,
            title: row.companyName.slice(0, 150),
            description: row.description,
            city: online ? null : row.city,
            contactName: row.contactName,
            phone: row.phone,
            status: 'approved',
            moderatedAt: new Date(),
            moderatedById: adminId,
            expiresAt: new Date(Date.now() + 365 * 86400000),
            data: {
              section: fd.section, adKind: 'offer', country: row.country || '', region: fd.region || '', address: row.address || '',
              bizCategories: fd.bizCategories || row.activity, coverage: fd.coverage || '', socials: row.socialLinks || '',
            },
          },
        });
      } catch (e) {
        console.error('Create listing from application error:', e);
      }
    }

    await logAudit({
      actorId: adminId,
      action: approve ? 'business_application.approve' : 'business_application.reject',
      entityType: 'business_application',
      entityId: id,
      details: approve ? { rewardPercent: percent } : { reason },
    });

    try {
      await prisma.notification.create({
        data: {
          userId: row.userId,
          type: approve ? 'business_approved' : 'business_rejected',
          title: approve ? 'Заявку бізнесу схвалено' : 'Заявку бізнесу відхилено', // i18n-ignore
          message: approve ? '' : reason,
          relatedEntityType: 'business_application',
          relatedEntityId: id,
        },
      });
    } catch (e) {
      console.error('Business application notification error:', e);
    }

    return NextResponse.json({ success: true, status: approve ? 'approved' : 'rejected' });
  } catch (error) {
    console.error('Moderate business application error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  return withAuth(request, (req) => handler(req, params.id));
}
