/**
 * POST /api/auth/register-business
 * Реєстрація бізнес користувача (Business або Business Premium)
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { setAuthCookie, setRefreshCookie } from '@/lib/cookies';
import { createSession } from '@/lib/session';
import { getApiT } from '@/i18n/server';
import { newRefCode, normalizeRefCode } from '@/lib/invites';
import { sendBusinessQuestions } from '@/lib/businessQuestions';

export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    // Rate limiting: 20 реєстрацій на IP за годину (спільний IP мобільних мереж / офісу)
    const ip = getClientIp(request);
    
    const rateLimit = checkRateLimit(`register-business:${ip}`, {
      interval: 60 * 60 * 1000, // 1 година
      maxRequests: 20
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { 
          error: t('api.auth.tooManyRegistrations'),
          retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000)
        },
        { 
          status: 429,
          headers: {
            'Retry-After': Math.ceil((rateLimit.resetTime - Date.now()) / 1000).toString()
          }
        }
      );
    }

    const body = await request.json();
    const { user: userData, business: businessData, ref } = body;

    // Валідація структури запиту
    if (!userData || !businessData) {
      return NextResponse.json(
        { error: t('api.auth.businessInvalidFormat') },
        { status: 400 }
      );
    }

    const { 
      firstName, 
      lastName, 
      email: rawEmail, 
      password, 
      phone, 
      city, 
      country: userCountry,
      originCountry,
      originCity,
      accountType = 'business',
    } = userData;
    const bizCity = typeof businessData?.city === 'string' && businessData.city.trim() ? businessData.city.trim() : city;
    const trimLoc = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 100) : null);
    // Email зберігаємо у нижньому регістрі без пробілів: мобільні клавіатури самі міняють регістр
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

    const {
      companyName,
      legalName,
      legalForm,
      companyCode,
      country: bizCountry,
      businessCategory,
      companyType,
      offerType,
      description,
      website,
      seekingPartner,
      seekingInvestor,
      seekingCustomer,
      seekingEmployee,
      offerToCustomers,
      offerToPartners,
      offerToInvestors,
      // Нові детальні поля
      partnerSearchDetails,
      investorSearchDetails,
      customerSearchDetails,
      employeeVacancies,
      logoUrl,
      bannerUrl
    } = businessData;

    // Валідація обов'язкових полів користувача
    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json(
        { error: t('api.auth.businessPersonalRequired') },
        { status: 400 }
      );
    }

    // Валідація обов'язкових полів бізнесу
    if (!companyName) {
      return NextResponse.json(
        { error: t('api.auth.companyNameRequired') },
        { status: 400 }
      );
    }

    // Дозволяємо тільки звичайний бізнес акаунт (преміум прибрано)
    if (accountType !== 'business') {
      return NextResponse.json({ error: t('api.auth.invalidBusinessType') }, { status: 400 });
    }

    // Валідація email формату
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: t('api.common.invalidEmail') },
        { status: 400 }
      );
    }

    // Валідація пароля (мінімум 8 символів, як у формі)
    if (password.length < 8) {
      return NextResponse.json(
        { error: t('api.auth.businessPasswordMin', { min: 8 }) },
        { status: 400 }
      );
    }

    // Перевірка чи email вже існує
    const existingUser = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: t('api.auth.businessEmailExists') },
        { status: 409 }
      );
    }

    // Хешування пароля
    const passwordHash = await hashPassword(password);

    // Хто запросив (код із посилання/QR); невідомий код тихо ігноруємо
    let referredById: number | null = null;
    const refCodeIn = normalizeRefCode(ref);
    if (refCodeIn) {
      const inviter = await prisma.user.findUnique({ where: { refCode: refCodeIn }, select: { id: true } }).catch(() => null);
      referredById = inviter?.id ?? null;
    }

    // Створення користувача та бізнесу в транзакції
    const result = await prisma.$transaction(async (tx: any) => {
      // Створення користувача
      const user = await tx.user.create({
        data: {
          role: 'business',
          accountType,
          firstName,
          lastName,
          email,
          phone: phone || null,
          city: city || null,
          country: trimLoc(userCountry),
          originCountry: trimLoc(originCountry),
          originCity: trimLoc(originCity),
          passwordHash,
          referredById,
          refCode: newRefCode(),
          isVerified: false,
          // підписка вимкнена — платформа безкоштовна
          subscriptionActive: false,
          subscriptionStartedAt: null,
          subscriptionExpiresAt: null,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          accountType: true,
          city: true,
          avatarUrl: true,
          isVerified: true,
          subscriptionActive: true,
          subscriptionStartedAt: true,
          subscriptionExpiresAt: true,
          createdAt: true,
        }
      });

      // Створення бізнес інформації

      const business = await tx.businessInfo.create({
        data: {
          userId: user.id,
          isApproved: false, // у каталозі з'явиться після схвалення заявки адміністратором
          companyName,
          // Юридичні дані — лише для нас, публічно не показуються
          legalName: typeof legalName === 'string' && legalName.trim() ? legalName.trim().slice(0, 200) : null,
          legalForm: typeof legalForm === 'string' && legalForm.trim() ? legalForm.trim().slice(0, 150) : null,
          companyCode: companyCode || null,
          city: bizCity || null,
          country: typeof bizCountry === 'string' && bizCountry.trim() ? bizCountry.trim().slice(0, 100) : null,
          businessCategory: businessCategory || null,
          companyType: ['fop', 'tov', 'other'].includes(companyType) ? companyType : null,
          offerType: offerType || null,
          description: description || null,
          website: website || null,
          phone: phone || null,
          email: email,
          seekingPartner: seekingPartner || false,
          seekingInvestor: seekingInvestor || false,
          seekingCustomer: seekingCustomer || false,
          seekingEmployee: seekingEmployee || false,
          // Преміум функції вимкнено
          offerToCustomers: false,
          offerToPartners: false,
          offerToInvestors: false,
          // Детальна інформація пошуку
          partnerSearchDetails: partnerSearchDetails || {},
          investorSearchDetails: investorSearchDetails || {},
          customerSearchDetails: customerSearchDetails || {},
          employeeVacancies: employeeVacancies || [],
          // Зображення
          logoUrl: logoUrl || null,
          bannerUrl: bannerUrl || null,
        },
        select: {
          id: true,
          companyName: true,
          companyCode: true,
          businessCategory: true,
          companyType: true,
          seekingPartner: true,
          seekingInvestor: true,
          seekingCustomer: true,
          seekingEmployee: true,
          offerToCustomers: true,
          offerToPartners: true,
          offerToInvestors: true,
          createdAt: true,
        }
      });

      // Заявка для адмін-панелі: адміністратор бачить, хто що подав, і схвалює — лише тоді бізнес потрапляє в каталог
      await tx.businessApplication.create({
        data: {
          userId: user.id,
          companyName,
          activity: String(businessCategory || companyType || '—').slice(0, 150),
          city: String(bizCity || '—').slice(0, 100),
          country: typeof bizCountry === 'string' && bizCountry.trim() ? bizCountry.trim().slice(0, 100) : null,
          contactName: `${firstName} ${lastName}`.trim().slice(0, 100),
          phone: String(phone || '—').slice(0, 30),
          website: website ? String(website).slice(0, 255) : null,
          description: String(description || companyName).slice(0, 4000),
          status: 'pending',
        },
      });

      return { user, business };
    });

    // Перше повідомлення від адміністрації із запитаннями для індивідуальної пропозиції
    await sendBusinessQuestions(result.user.id);

    const { token, refreshToken } = await createSession(
      {
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        accountType: result.user.accountType,
      },
      request
    );

    // Створити відповідь з токеном в JSON для клієнта
    const response = NextResponse.json({
      success: true,
      message: t('api.auth.businessCreated'),
      user: {
        ...result.user,
        businessInfo: result.business
      },
      token,
    }, { status: 201 });

    // ТАКОЖ зберегти токен в httpOnly cookie для безпеки
    setAuthCookie(response, token);
    setRefreshCookie(response, refreshToken);

    return response;

  } catch (error) {
    console.error('Business registration error:', error);
    
    // Детальніше логування для відладки
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
    
    return NextResponse.json(
      { error: t('api.auth.businessRegisterError') },
      { status: 500 }
    );
  }
}
