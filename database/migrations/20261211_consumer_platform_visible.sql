-- «Платформа споживача та підприємця» завжди в каталозі й доступна для оголошень бізнесу (офлайн / онлайн).
INSERT INTO projects (slug, icon, color, name_uk, name_en, description_uk, description_en, status, sort_order, updated_at)
VALUES ('consumer-platform', '🧾', '#334155', 'Платформа споживача та підприємця', 'Consumer & entrepreneur platform',
  'Об’єднуємо споживачів, підприємців та активних людей в єдину спільноту можливостей.',
  'We unite consumers, entrepreneurs and active people into one community of opportunities.', 'active', 0, NOW())
ON CONFLICT (slug) DO UPDATE SET status = 'active', sort_order = 0, updated_at = NOW();
