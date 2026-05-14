# Clinic Management System

Monorepo: React (Vite) client + Express API + Prisma (MySQL).

## Prerequisites

- Node.js 20+
- MySQL or MariaDB (included with **WAMP** on Windows)

## Database: WAMP Server (Windows)

The app uses **Prisma + MySQL** (`server/prisma/schema.prisma`). WAMP ships MySQL/MariaDB on **localhost:3306** by default.

1. Start **WAMP** until the tray icon is green; confirm **MySQL** is running.
2. Create the database (phpMyAdmin → **SQL**, or MySQL console):
   - Open [`server/prisma/create-database-wamp.sql`](server/prisma/create-database-wamp.sql) and run its `CREATE DATABASE` statement, or run:
   - `CREATE DATABASE IF NOT EXISTS clinic_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
3. Edit **`server/.env`** → `DATABASE_URL` to match your MySQL user:
   - **Typical WAMP default** (user `root`, **empty** password):  
     `DATABASE_URL="mysql://root:@localhost:3306/clinic_db"`  
     (Note the colon before `@`: empty password.)
   - **If root has a password**:  
     `DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/clinic_db"`
4. If `npm run db:push` fails with **“Specified key was too long; max key length is 1000 bytes”**, your MySQL/InnoDB utf8mb4 index limit is strict (common on WAMP). This project’s Prisma schema uses explicit `@db.VarChar(...)` lengths on IDs and indexed strings to stay under that limit—use the latest `schema.prisma` from the repo.

5. If `db:push` still fails with **P1000**, the username/password in `DATABASE_URL` do not match WAMP’s MySQL (check phpMyAdmin → User accounts, or reset root password in WAMP menus).

## Setup

1. Copy environment files:
   - `server/.env.example` → `server/.env` (then adjust `DATABASE_URL` for WAMP as above)
   - `client/.env.example` → `client/.env`

2. Install and generate Prisma client:

```bash
npm install
npm run db:generate
npm run db:push
```

3. Development:

```bash
npm run dev
```

- API: `http://localhost:4000`
- Client: `http://localhost:5173`

## Default roles

Seed creates roles: `SUPER_ADMIN`, `DOCTOR`, `RECEPTIONIST`, `NURSE`, `LAB_TECH`, `PHARMACIST`, `ACCOUNTANT`, `PATIENT`.

Create the first admin via `POST /api/v1/auth/register` **after** `npm run db:seed -w server` (roles must exist). Registration only works when the user table is empty.
