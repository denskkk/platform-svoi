-- Бізнес з'являється в каталозі лише після схвалення адміністратором; усі наявні вважаються схваленими
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT TRUE;
