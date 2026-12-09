-- Налаштування аудиторії бізнесу: кому показувати оголошення (стать, країни, міста, інтереси, для людей чи для бізнесу)
ALTER TABLE business_info ADD COLUMN IF NOT EXISTS targeting JSONB NOT NULL DEFAULT '{}'::jsonb;
