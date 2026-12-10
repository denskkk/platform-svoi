-- Звідки родом (країна, місто); «де живе зараз» — це users.country / users.city.
ALTER TABLE users ADD COLUMN IF NOT EXISTS origin_country VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS origin_city VARCHAR(100);
