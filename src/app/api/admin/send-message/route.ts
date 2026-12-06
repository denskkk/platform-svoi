/**
 * POST /api/admin/send-message { userId, text }
 * Личное сообщение от администратора/модератора любому пользователю (настройки приватности получателя не мешают:
 * это служебное обращение). Приходит в обычный чат + уведомление + push.
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasAdminPermission } from '@/lib/adminAccess';
import { withAuth } from '@/lib/authMiddleware';
import { getApiT } from '@/i18n/server';
import { notifyFeed } from '@/lib/notify';

export const dynamic = 'force-dynamic';

async function handler(request: NextRequest) {
  const t = getApiT(request);
  try {
    const me = Number((request as any).user?.userId);
    if (!(await hasAdminPermission(me, 'reports.handle'))) return NextResponse.json({ error: t('api.common.adminOnly') }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    const userId = Number(body?.userId);
    const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 4000) : '';
    if (!Number.isInteger(userId) || userId <= 0 || userId === me || !text) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!target) return NextResponse.json({ error: t('api.common.invalidData') }, { status: 404 });

    const [user1Id, user2Id] = me < userId ? [me, userId] : [userId, me];
    const conversation = (await prisma.conversation.findFirst({ where: { user1Id, user2Id } }))
      || (await prisma.conversation.create({ data: { user1Id, user2Id } }));
    await prisma.message.create({ data: { conversationId: conversation.id, senderId: me, receiverId: userId, content: text } });
    await prisma.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
    await notifyFeed({ type: 'new_message', recipientId: userId, actorId: me, entityType: 'user', entityId: me });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin send-message error:', error);
    return NextResponse.json({ error: t('api.common.serverError') }, { status: 500 });
  }
}

export async function POST(request: NextRequest) { return withAuth(request, handler); }
