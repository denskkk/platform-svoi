/**
 * GET /api/listings/for-you — оголошення схвалених бізнесів, що збігаються з інтересами й містом користувача (для стрічки).
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { getBlockedIds } from '@/lib/blocks';
import { listingInclude, loadSavedIds, publicWhere, serializeListing } from '@/lib/listings';
import { interestTokens, scoreListing } from '@/lib/businessMatch';
import { matchesTargeting, sanitizeTargeting } from '@/lib/businessTargeting';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);

    const me: any = await prisma.user.findUnique({
      where: { id: userId },
      select: { gender: true, accountType: true, hobbies: true, outdoorActivities: true, lifestyle: true, sports: true, cuisinePreference: true, profession: true, hasCar: true, beautyServices: true, usesServices: true, city: true, country: true },
    });
    if (!me) return NextResponse.json({ listings: [] });
    const tokens = interestTokens(me);
    const blocked = await getBlockedIds(userId);

    const rows = await prisma.listing.findMany({
      where: {
        AND: [
          publicWhere(null),
          { owner: { accountType: 'business', businessInfo: { is: { isApproved: true } } } },
          { ownerId: { notIn: [userId, ...blocked] } },
        ],
      },
      orderBy: { id: 'desc' },
      take: 300,
      include: listingInclude,
    });

    // Налаштування аудиторії бізнесів: показуємо лише тим, на кого вони розраховані
    const infos = await prisma.businessInfo.findMany({ where: { userId: { in: Array.from(new Set<number>(rows.map((r: any) => r.ownerId))) } }, select: { userId: true, targeting: true } }).catch(() => []);
    const targetingOf = new Map<number, ReturnType<typeof sanitizeTargeting>>(infos.map((i: any) => [i.userId, sanitizeTargeting(i.targeting)]));
    const eligible = rows.filter((r: any) => { const tg = targetingOf.get(r.ownerId); return !tg || matchesTargeting(tg, me); });

    const scored = eligible.map((r: any) => {
      const d = (r.data && typeof r.data === 'object' ? r.data : {}) as Record<string, unknown>;
      const text = `${r.title} ${r.description} ${d.bizCategories ?? ''} ${d.section ?? ''} ${targetingOf.get(r.ownerId)?.interests ?? ''}`;
      return { r, score: scoreListing(tokens, text, r.city, typeof d.country === 'string' ? d.country : null, me) };
    }).filter((x: any) => x.score > 0).sort((a: any, b: any) => b.score - a.score || b.r.id - a.r.id).slice(0, 8);

    const saved = await loadSavedIds(prisma, userId, scored.map((x: any) => x.r.id));
    return NextResponse.json({ listings: scored.map((x: any) => serializeListing(x.r, userId, saved)) });
  } catch (e) {
    console.error('[listings for-you]', e);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
