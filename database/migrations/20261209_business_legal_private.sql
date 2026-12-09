-- Внутренние (не публичные) юридические данные бизнеса: юр. название / ФИО ФОП и юр. форма (ФОП, ТОВ, SRO, LLC, самозанятый...).
-- Видны только владельцу и персоналу; публично бизнес показывается образным названием.
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS legal_name VARCHAR(200);
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS legal_form VARCHAR(150);
ALTER TABLE business_applications ADD COLUMN IF NOT EXISTS legal_name VARCHAR(200);
ALTER TABLE business_applications ADD COLUMN IF NOT EXISTS legal_form VARCHAR(150);
