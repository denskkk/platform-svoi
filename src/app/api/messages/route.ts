/**
 * GET /api/messages
 * Отримати повідомлення користувача
 * 
 * POST /api/messages
 * Відправити повідомлення
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthWithPermission } from '@/lib/api-middleware';
import { getApiT } from '@/i18n/server';
import { checkRateLimit } from '@/lib/rateLimit';
import { isBlockedBetween } from '@/lib/blocks';
import { isAllowedByOwner, businessAcceptsMessages } from '@/lib/userSettings';

// GET - Отримати повідомлення
export async function GET(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'VIEW_MESSAGES');
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const withUserId = searchParams.get('withUserId');

    let messages;

    const withId = withUserId ? Number(withUserId) : 0;
    if (withUserId && (!Number.isInteger(withId) || withId <= 0)) {
      return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    }

    if (withUserId) {
      // Отримати переписку з конкретним користувачем
      messages = await prisma.message.findMany({
        where: {
          OR: [
            { senderId: auth.user.userId, receiverId: withId },
            { senderId: withId, receiverId: auth.user.userId }
          ]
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
          receiver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 200
      });
      // Віддаємо останні 200 повідомлень у хронологічному порядку (історія не росте безмежно)
      messages = messages.reverse();
    } else {
      // Отримати список всіх чатів
      messages = await prisma.message.findMany({
        where: {
          OR: [
            { senderId: auth.user.userId },
            { receiverId: auth.user.userId }
          ]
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
          receiver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 300
      });
    }

    return NextResponse.json({ messages });

  } catch (error) {
    console.error('Get messages error:', error);
    return NextResponse.json(
      { error: t('api.common.serverError') },
      { status: 500 }
    );
  }
}

// POST - Відправити повідомлення
export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    const auth = await requireAuthWithPermission(request, 'SEND_MESSAGE');
    if (auth.error) return auth.error;

    const body = await request.json();
    // Приймаємо і `text` (старі клієнти: реакції на історії, запити в оголошеннях), і `content`
    const receiverId = body.receiverId;
    const text = body.text ?? body.content;

    if (!receiverId || typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { error: t('api.chat.recipientAndTextRequired') },
        { status: 400 }
      );
    }
    if (!Number.isInteger(Number(receiverId)) || Number(receiverId) <= 0 || typeof text !== 'string' || text.length > 4000) {
      return NextResponse.json({ error: t('api.common.invalidData') }, { status: 400 });
    }
    if (!checkRateLimit(`msg:${auth.user.userId}`, { interval: 60 * 1000, maxRequests: 60 }).allowed) {
      return NextResponse.json({ error: t('api.common.tooManyRequests') }, { status: 429 });
    }

    if (await isBlockedBetween(Number(auth.user.userId), Number(receiverId))) {
      return NextResponse.json({ error: t('api.feed.blocked') }, { status: 403 });
    }

    const me = Number(auth.user.userId);
    const other = Number(receiverId);
    if (me === other) return NextResponse.json({ error: t('api.chat.selfConversation') }, { status: 400 });
    if (!(await isAllowedByOwner(other, me, 'messages')) || !(await businessAcceptsMessages(other))) {
      return NextResponse.json({ error: t('api.chat.messagesRestricted') }, { status: 403 });
    }

    // Повідомлення завжди належить діалогу (conversationId обов'язковий у схемі): знаходимо або створюємо
    const [user1Id, user2Id] = me < other ? [me, other] : [other, me];
    const conversation = (await prisma.conversation.findFirst({ where: { user1Id, user2Id } }))
      || (await prisma.conversation.create({ data: { user1Id, user2Id } }));

    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: me,
        receiverId: other,
        content: text.trim(),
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
        receiver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          }
        }
      }
    });

    await prisma.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });

    // Створити сповіщення
    await prisma.notification.create({
      data: {
        userId: Number(receiverId),
        type: 'new_message',
        title: 'Нове повідомлення', // i18n-ignore
        message: `${auth.user.email} надіслав вам повідомлення`, // i18n-ignore
        relatedUserId: auth.user.userId,
      }
    });

    return NextResponse.json({
      success: true,
      message: t('api.chat.messageSent'),
      data: message,
    }, { status: 201 });

  } catch (error) {
    console.error('Send message error:', error);
    return NextResponse.json(
      { error: t('api.common.serverError') },
      { status: 500 }
    );
  }
}
