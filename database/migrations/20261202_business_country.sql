-- Країна діяльності бізнесу (реєстрація бізнес-акаунта). Additive.
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS country VARCHAR(100);
