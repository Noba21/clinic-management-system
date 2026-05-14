-- Run in phpMyAdmin (SQL tab) or: mysql -u root -p < create-database-wamp.sql
-- WAMP default user is often `root` with no password (mysql -u root).

CREATE DATABASE IF NOT EXISTS clinic_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
