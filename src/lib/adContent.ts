/**
 * Эвристика: «текст похож на рекламу товаров/услуг». Нужна, чтобы с личных аккаунтов такие посты попадали
 * в очередь проверки админа (реклама разрешена только с бизнес-аккаунта). Это НЕ блокировка: ложные срабатывания
 * решает человек. Работает по подсказкам (uk/ru/en); порог — два независимых признака.
 */
export interface AdVerdict { flagged: boolean; score: number; reasons: string[] }

const RULES: Array<{ code: string; weight: number; re: RegExp }> = [
  { code: 'price', weight: 2, re: /(\d[\d\s.,]*\s?(?:₴|грн|uah|\$|usd|€|eur|zł|pln|£|руб|₽)|(?:₴|\$|€)\s?\d|\b(?:ціна|цена|price|вартість|стоимость)\b\s*[:\-–]?\s*\d)/i },
  { code: 'phone', weight: 2, re: /(?:\+\d{1,3}[\s\-()]*)?(?:\d[\s\-()]?){9,12}\d/ },
  { code: 'order', weight: 1, re: /(замовля|замовте|замовлення|заказыва|заказ\b|order now|пишіть у (?:дірект|direct|особист|приват)|пишите в (?:директ|личку|лс)|дзвоніть|звоните|звертайтесь|обращайтесь|dm me|whatsapp|viber|telegram)/i },
  { code: 'sale', weight: 1, re: /(знижк|скидк|акці[яї]|акция|розпродаж|распродаж|sale\b|discount|безкоштовна доставка|бесплатная доставка|в наявності|в наличии|під замовлення|под заказ)/i },
  { code: 'service', weight: 1, re: /(надаю послуги|надаємо послуги|предоставляю услуги|оказываю услуги|пропоную послуги|пропонуємо|предлагаю|предлагаем|майстер|мастер|ремонт|доставка|перевезення|перевозк|клінінг|уборк|manicure|манікюр|перукар|barber|massage|масаж|репетитор|юридичн|юрист|бухгалтер)/i },
  { code: 'link', weight: 1, re: /(t\.me\/|instagram\.com\/|wa\.me\/|olx\.|facebook\.com\/(?!profile)|https?:\/\/(?!sviydlyasvoih)[^\s]+\.(?:com|ua|pl|de|eu|shop|store)\b)/i },
  { code: 'tag', weight: 3, re: /#(?:реклама|ad\b|sponsored|promo|акція)/i },
];

export function detectAd(text: string): AdVerdict {
  const t = (text || '').slice(0, 4000);
  if (t.trim().length < 15) return { flagged: false, score: 0, reasons: [] };
  const reasons: string[] = [];
  let score = 0;
  for (const r of RULES) if (r.re.test(t)) { reasons.push(r.code); score += r.weight; }
  return { flagged: score >= 3, score, reasons };
}
