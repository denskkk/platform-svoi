/**
 * GET /api/conversations/[id]/messages
 * Получить все сообщения в диалоге
 * 
 * POST /api/conversations/[id]/messages
 * Отправить сообщение в диалог
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { getAuthCookie } from '@/lib/cookies';
import { guardChatUser } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: {
    id: string;
  };
}

// GET - Получить все сообщения диалога
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  const t = getApiT(request);
  try {
    // Проверка авторизации
    let token = getAuthCookie(request);
    
    if (!token) {
      const authHeader = request.headers.get('authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }
    
    if (!token) {
      return NextResponse.json(
        { error: t('api.common.notAuthorized') },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: t('api.common.invalidToken') },
        { status: 401 }
      );
    }

    const userId = decoded.userId;
    const conversationId = parseInt(params.id);

    if (isNaN(conversationId)) {
      return NextResponse.json(
        { error: t('api.chat.invalidConversationId') },
        { status: 400 }
      );
    }

    const readGuard = await guardChatUser(userId, { write: false }, t);
    if (readGuard) return readGuard;

    // Проверяем доступ к диалогу
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        OR: [
          { user1Id: userId },
          { user2Id: userId }
        ]
      }
    });

    if (!conversation) {
      return NextResponse.json(
        { error: t('api.chat.conversationNotFound') },
        { status: 404 }
      );
    }

    // Получаем сообщения
    const { searchParams } = new URL(request.url);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50') || 50));
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0') || 0);

    const clearedAt = conversation.user1Id === userId ? conversation.user1ClearedAt : conversation.user2ClearedAt;
    const messages = await prisma.message.findMany({
      where: {
        conversationId,
        ...(clearedAt ? { createdAt: { gt: clearedAt } } : {}),
      },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          }
        },
        replyTo: {
          select: { id: true, content: true, senderId: true, sender: { select: { firstName: true } } }
        },
      },
      orderBy: {
        createdAt: 'asc'
      },
      skip: offset,
      take: limit,
    });

    // Помечаем непрочитанные сообщения как прочитанные
    await prisma.message.updateMany({
      where: {
        conversationId,
        receiverId: userId,
        isRead: false
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });

    return NextResponse.json({
      messages,
      total: await prisma.message.count({ where: { conversationId } })
    });

  } catch (error) {
    console.error('Get messages error:', error);
    return NextResponse.json(
      { error: t('api.common.serverError') },
      { status: 500 }
    );
  }
}

// POST - Отправить сообщение
export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  const t = getApiT(request);
  try {
    // Проверка авторизации
    let token = getAuthCookie(request);
    
    if (!token) {
      const authHeader = request.headers.get('authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }
    
    if (!token) {
      return NextResponse.json(
        { error: t('api.common.notAuthorized') },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: t('api.common.invalidToken') },
        { status: 401 }
      );
    }

    const userId = decoded.userId;
    const conversationId = parseInt(params.id);

    if (isNaN(conversationId)) {
      return NextResponse.json(
        { error: t('api.chat.invalidConversationId') },
        { status: 400 }
      );
    }

    const writeGuard = await guardChatUser(userId, { write: true }, t);
    if (writeGuard) return writeGuard;

    const body = await request.json();
    const { content } = body;

    if (!content || content.trim().length === 0) {
      return NextResponse.json(
        { error: t('api.chat.emptyMessage') },
        { status: 400 }
      );
    }

    if (content.length > 5000) {
      return NextResponse.json(
        { error: t('api.chat.messageTooLong', { max: 5000 }) },
        { status: 400 }
      );
    }

    // Проверяем доступ к диалогу
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        OR: [
          { user1Id: userId },
          { user2Id: userId }
        ]
      }
    });

    if (!conversation) {
      return NextResponse.json(
        { error: t('api.chat.conversationNotFound') },
        { status: 404 }
      );
    }

    // Відповідь на повідомлення: воно має бути з цього ж діалогу
    let replyToId: number | null = null;
    if (body.replyToId) {
      const rid = Number(body.replyToId);
      const target = Number.isInteger(rid) && rid > 0 ? await prisma.message.findFirst({ where: { id: rid, conversationId }, select: { id: true } }) : null;
      replyToId = target ? target.id : null;
    }

    // Определяем получателя
    const receiverId = conversation.user1Id === userId ? conversation.user2Id : conversation.user1Id;

    // Создаем сообщение
    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        receiverId,
        content: content.trim(),
        replyToId,
      },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          }
        },
        replyTo: {
          select: { id: true, content: true, senderId: true, sender: { select: { firstName: true } } }
        },
      }
    });

    // Обновляем время последнего сообщения в диалоге
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() }
    });

    // Push отримувачу: ім'я автора + початок тексту
    import('@/lib/push').then((m) => m.sendPushToUser(receiverId, {
      title: [message.sender?.firstName, message.sender?.lastName].filter(Boolean).join(' ') || 'Свій для своїх', // i18n-ignore
      body: content.trim().slice(0, 120),
      url: `/chat?with=${userId}`,
    }, 'new_message')).catch(() => undefined);

    return NextResponse.json({
      message
    }, { status: 201 });

  } catch (error) {
    console.error('Send message error:', error);
    return NextResponse.json(
      { error: t('api.common.serverError') },
      { status: 500 }
    );
  }
}
