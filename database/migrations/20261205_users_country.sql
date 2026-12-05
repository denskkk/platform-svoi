-- Країна проживання користувача (раніше було лише місто України)
ALTER TABLE users ADD COLUMN IF NOT EXISTS country VARCHAR(100);
