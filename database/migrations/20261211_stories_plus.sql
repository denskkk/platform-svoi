-- Історії+: кнопка-посилання, тривалість фото, текстові історії з фоном.
ALTER TABLE stories ADD COLUMN IF NOT EXISTS link_url VARCHAR(255);
ALTER TABLE stories ADD COLUMN IF NOT EXISTS link_label VARCHAR(40);
ALTER TABLE stories ADD COLUMN IF NOT EXISTS duration_sec SMALLINT;
ALTER TABLE stories ADD COLUMN IF NOT EXISTS bg VARCHAR(20);
