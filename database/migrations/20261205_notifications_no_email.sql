-- Сповіщення «нове повідомлення» раніше містили e-mail відправника. Прибираємо персональні дані зі старих записів.
UPDATE notifications SET message = NULL WHERE type = 'new_message';
