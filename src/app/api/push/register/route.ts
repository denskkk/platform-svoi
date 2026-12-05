/**
 * POST   /api/push/register { token, platform: 'ios'|'android' } — зберегти токен пристрою поточного користувача
 * DELETE /api/push/register { token }                             — прибрати (вихід з акаунта)
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = Number(auth.user.userId);
    const body = await request.json().catch(() => ({}));
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const platform = body?.platform === 'ios' ? 'ios' : body?.platform === 'android' ? 'android' : '';
    if (!token || token.length > 512 || !platform) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    // Токен належить пристрою: якщо в апці зайшов інший користувач — переприв'язуємо
    await prisma.pushDevice.upsert({ where: { token }, update: { userId, platform }, create: { userId, token, platform } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Push register error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const body = await request.json().catch(() => ({}));
    if (typeof body?.token === 'string') await prisma.pushDevice.deleteMany({ where: { token: body.token, userId: Number(auth.user.userId) } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Push unregister error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}
