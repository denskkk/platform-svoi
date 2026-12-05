import { prisma } from '@/lib/prisma';

/**
 * Перше повідомлення бізнесу після подачі заявки: від імені адміністрації (найстаріший адмін) у звичайний чат.
 * Відповіді приходять адміністратору в чат; на їх основі формулюється індивідуальна пропозиція співпраці.
 */
const QUESTIONS = `Вітаємо! Вашу заявку отримано.

Пропозицію щодо співпраці ми формулюємо індивідуально — на основі ваших відповідей на кілька запитань:

1. Чи є у вас штатний бухгалтер, юрист, SMM-спеціаліст/медійник? Чи користуєтесь такими послугами й чи хотіли б їх отримувати від нас? Хто веде ваш сайт і соцмережі?
2. Де ви робите закупівлі для бізнесу? Чи готові робити їх через нашу платформу?
3. Чи є у вас система знижок? Яку знижку готові давати постійним клієнтам, яких ми приводимо з платформи?
4. Скільки ви витрачаєте на залучення клієнтів і рекламу?
5. Який відсоток із закритого чека готові виділяти на реферальну систему залучення клієнтів?
6. Чи готові запрошувати своїх клієнтів на платформу та розмістити наклейки з QR-кодом «Свій для своїх» у закладі?

Просто відповідайте тут, у чаті.`; // i18n-ignore

export async function sendBusinessQuestions(userId: number): Promise<void> {
  try {
    const admin = await prisma.user.findFirst({ where: { role: 'admin', isActive: true, id: { not: userId } }, orderBy: { id: 'asc' }, select: { id: true } });
    if (!admin) return;
    const [user1Id, user2Id] = admin.id < userId ? [admin.id, userId] : [userId, admin.id];
    const conversation = (await prisma.conversation.findFirst({ where: { user1Id, user2Id } }))
      || (await prisma.conversation.create({ data: { user1Id, user2Id } }));
    await prisma.message.create({ data: { conversationId: conversation.id, senderId: admin.id, receiverId: userId, content: QUESTIONS } });
    await prisma.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
  } catch (e) {
    console.error('[businessQuestions]', e);
  }
}
