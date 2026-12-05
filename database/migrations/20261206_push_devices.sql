-- Токени пристроїв для push-сповіщень (additive)
CREATE TABLE IF NOT EXISTS push_devices (
  push_device_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  token VARCHAR(512) NOT NULL UNIQUE,
  platform VARCHAR(10) NOT NULL,
  locale VARCHAR(5),
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS push_devices_user_idx ON push_devices(user_id);
