/**
 * GET /api/business-info/targeting — налаштування аудиторії свого бізнесу
 * PUT /api/business-info/targeting — зберегти { audience, gender, countries, cities, interests }
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { EMPTY_TARGETING, sanitizeTargeting } from '@/lib/businessTargeting';

export const dynamic = 'force-dynamic';

async function load(request: NextRequest, t: ReturnType<typeof getApiT>) {
  const auth = await requireAuth(request);
  if (auth.error) return { error: auth.error };
  const userId = Number(auth.user.userId);
  const info = await prisma.businessInfo.findUnique({ where: { userId }, select: { id: true, targeting: true } });
  if (!info) return { error: NextResponse.json({ error: t('api.listings.businessRequired') }, { status: 403 }) };
  return { userId, info };
}

export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const r = await load(request, t);
    if (r.error) return r.error;
    return NextResponse.json({ targeting: { ...EMPTY_TARGETING, ...sanitizeTargeting(r.info!.targeting) } });
  } catch (e) {
    console.error('[business targeting get]', e);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const t = getApiT(request);
  try {
    const r = await load(request, t);
    if (r.error) return r.error;
    const body = await request.json().catch(() => ({}));
    const targeting = sanitizeTargeting(body);
    await prisma.businessInfo.update({ where: { userId: r.userId }, data: { targeting } });
    return NextResponse.json({ success: true, targeting });
  } catch (e) {
    console.error('[business targeting put]', e);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
