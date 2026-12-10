/**
 * POST /api/auth/register
 * Реєстрація нового користувача
 */

import { newRefCode, normalizeRefCode } from '@/lib/invites';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { setAuthCookie, setRefreshCookie } from '@/lib/cookies';
import { createSession } from '@/lib/session';
import { getApiT } from '@/i18n/server';

export async function POST(request: NextRequest) {
  const t = getApiT(request);
  try {
    // Rate limiting: 20 реєстрацій на IP за годину (спільний IP мобільних мереж / офісу)
    const ip = getClientIp(request);
    
    const rateLimit = checkRateLimit(`register:${ip}`, {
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
    const { 
      firstName,
      middleName,
      lastName, 
      email: rawEmail, 
      password, 
      phone, 
      city, 
      country: rawCountry,
      originCountry: rawOriginCountry,
      originCity: rawOriginCity,
      accountType = 'basic',
      educationLevel,
      educationDetails,
      employmentStatus,
      avatarUrl,
      avatarBase64,
      socialLinks,
      ref,
      acceptTerms,
      gender: rawGender,
      age: rawAge,
    } = body;
    const gender = ['male', 'female', 'other'].includes(rawGender) ? rawGender : null;
    const ageNum = Number(rawAge);
    const age = Number.isInteger(ageNum) && ageNum >= 14 && ageNum <= 120 ? ageNum : null;
    // Email зберігаємо у нижньому регістрі без пробілів: мобільні клавіатури самі міняють регістр
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

    // Без явної згоди з Умовами та Політикою конфіденційності реєстрація неможлива (як у всіх соцмережах)
    if (acceptTerms !== true) {
      return NextResponse.json({ error: t('api.auth.termsRequired') }, { status: 400 });
    }

    // Валідація обов'язкових полів
    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json(
        { error: t('api.common.requiredFields') },
        { status: 400 }
      );
    }

    // Дозволяємо базовий акаунт та акаунт глядача
    const validAccountTypes = ['basic', 'viewer'];
    if (!validAccountTypes.includes(accountType)) {
      return NextResponse.json({ error: t('api.common.invalidAccountType') }, { status: 400 });
    }

    // Валідація email формату
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: t('api.common.invalidEmail') },
        { status: 400 }
      );
    }

    // Валідація пароля (мінімум 8 символів для всіх типів)
    if (password.length < 8) {
      return NextResponse.json(
        { error: t('api.auth.passwordMin', { min: 8 }) },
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
        { error: t('api.auth.emailExists') },
        { status: 409 }
      );
    }

    // Хешування пароля
    const passwordHash = await hashPassword(password);

  // Обробка avatarBase64 якщо передано
  let finalAvatarUrl = avatarUrl;
  if (avatarBase64 && avatarBase64.startsWith('data:image/')) {
    try {
      const { writeFile, mkdir } = await import('fs/promises');
      const { join } = await import('path');
      const { existsSync } = await import('fs');
      const sharp = await import('sharp');
      
      // Витягуємо base64 дані
      const base64Data = avatarBase64.split(',')[1];
      const buffer = Buffer.from(base64Data, 'base64');
      
      // Створюємо унікальне ім'я файлу
      const timestamp = Date.now();
      const filename = `avatar-${timestamp}.webp`;
      
      // Шлях до папки uploads
      const baseUploadsRoot = process.env.UPLOADS_DIR || join(process.cwd(), 'public', 'uploads');
      const uploadsDir = join(baseUploadsRoot, 'avatars');
      
      // Створюємо папку якщо не існує
      if (!existsSync(uploadsDir)) {
        await mkdir(uploadsDir, { recursive: true });
      }
      
      // Оптимізуємо зображення
      const optimizedBuffer = await sharp.default(buffer)
        .resize(400, 400, {
          fit: 'cover',
          position: 'center',
        })
        .webp({ quality: 85 })
        .toBuffer();
      
      // Зберігаємо файл
      const filePath = join(uploadsDir, filename);
      await writeFile(filePath, optimizedBuffer);
      
      // Встановлюємо URL для БД
      finalAvatarUrl = `/uploads/avatars/${filename}`;
    } catch (err) {
      console.error('Error saving avatar:', err);
      // Продовжуємо реєстрацію без аватару
    }
  }

  // Хто запросив: реферальний код із посилання/QR (невідомий код тихо ігноруємо)
  let referredById: number | null = null;
  const refCodeIn = normalizeRefCode(ref);
  if (refCodeIn) {
    const inviter = await prisma.user.findUnique({ where: { refCode: refCodeIn }, select: { id: true } }).catch(() => null);
    referredById = inviter?.id ?? null;
  }

  // Створення користувача з усіма полями
  const now = new Date();

    const created = await prisma.$transaction(async (tx: typeof prisma) => {
      const newUser = await tx.user.create({
        data: {
          role: 'user',
          termsAcceptedAt: new Date(),
          accountType,
          firstName,
          middleName: middleName || null,
          lastName,
          email,
          phone: phone || null,
          city: city || null,
          country: typeof rawCountry === 'string' && rawCountry.trim() ? rawCountry.trim().slice(0, 100) : null,
          originCountry: typeof rawOriginCountry === 'string' && rawOriginCountry.trim() ? rawOriginCountry.trim().slice(0, 100) : null,
          originCity: typeof rawOriginCity === 'string' && rawOriginCity.trim() ? rawOriginCity.trim().slice(0, 100) : null,
          gender,
          age,
          avatarUrl: finalAvatarUrl || null,
          socialLinks: socialLinks ? socialLinks : null,
          passwordHash,
          referredById,
          refCode: newRefCode(),
          isVerified: false,
          educationLevel: educationLevel || null,
          educationDetails: educationDetails || null,
          employmentStatus: employmentStatus || null,
          // Підписки немає, платформа безкоштовна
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

      return newUser
    });

    const returnedUser = await prisma.user.findUnique({
      where: { id: created.id },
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
        isAdmin: true,
        subscriptionActive: true,
        subscriptionStartedAt: true,
        subscriptionExpiresAt: true,
        createdAt: true,
      }
    });

    const { token, refreshToken } = await createSession(
      {
        id: created.id,
        email: created.email,
        role: created.role,
        accountType: created.accountType,
      },
      request
    );

    // Створити відповідь з токеном в JSON для клієнта
    const response = NextResponse.json({
      success: true,
      message: t('api.auth.registerSuccess'),
      user: returnedUser || created,
      token,
    }, { status: 201 });

    // ТАКОЖ зберегти токен в httpOnly cookie для безпеки
    setAuthCookie(response, token);
    setRefreshCookie(response, refreshToken);

    return response;

  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: t('api.common.serverError') },
      { status: 500 }
    );
  }
}
