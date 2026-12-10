-- Бізнес: формат роботи (офлайн за адресою / онлайн по місту / онлайн по країні) і адміністратор для зв'язку з замовленнями.
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS service_scope VARCHAR(20);
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS admin_user_id INTEGER;
