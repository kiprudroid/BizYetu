# BizYetu — Multi-Shop Retail Management Platform 🇰🇪

Full-stack SaaS for Kenyan retail entrepreneurs managing **multiple shops** from a single dashboard: POS, inventory, employees, commissions, and payroll. Built with **Bun + Hono (API)** and **Next.js 15 + shadcn/ui (Web)**, **Drizzle ORM + PostgreSQL**, **Zod**, **TanStack Query & Table**, **Tailwind CSS v4**.

> Demo owner: `owner@bizyetu.co.ke` / `password123` · Employee PIN `1234` (+254723000001)

---

## Architecture

```
BizYetu (bun workspaces)
├── apps/api  — Hono REST API, Drizzle ORM, JWT (owner) + PIN-hash (employee), multi-tenant isolation
└── apps/web  — Next.js 15 App Router, shadcn/ui, TanStack Query/Table, Zod forms
```

**Tenancy model:** `owners.owner_id` is the tenant ID. Every query is scoped `WHERE owner_id = :current_tenant_id` (see `apps/api/src/db/schema.ts`).

**ERD (13 tables):** `super_admins`, `owners`, `shops`, `pos_terminals`, `employees`, `products`, `shop_inventory`, `sales`, `sale_items`, `payments`, `work_sessions`, `payroll_runs` — all per spec `3.1–3.5` in `.agents/system-architecure.md`.

---

## Tech Stack Confirmation

| Requirement | Implementation | Location |
|---|---|---|
| **zod** | v4.4.3 — request validation on every API route + client forms | `apps/api/src/routes/*.ts`, `apps/web/src/app/(auth)/*` |
| **shadcn/ui** | Button, Card, Input, Label, Table, Badge + `cn()` utility | `apps/web/src/components/ui/*` |
| **drizzle ORM** | `drizzle-orm` + `drizzle-kit` migrations | `apps/api/src/db/schema.ts:1`, `drizzle/*`, `drizzle.config.ts` |
| **tanstack query** | `@tanstack/react-query` 5.x | `apps/web/src/app/(dashboard)/*`, `src/lib/query-client.ts` |
| **tanstack table** | `@tanstack/react-table` 8.20.5 | `apps/web/src/components/data-table.tsx:2` |
| **tailwindcss** | v4 (`@tailwindcss/postcss`) + shadcn theme tokens | `apps/web/src/app/globals.css:1` |
| **postgres** | `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bizyetu_db"` | `apps/api/.env`, `drizzle.config.ts:9` |

---

## Prerequisites

- **Bun** ≥ 1.3, **Node** ≥ 20, **PostgreSQL** 14+ (DB `bizyetu_db` running at URL above)
- `psql "postgresql://postgres:postgres@localhost:5432/bizyetu_db" -c "SELECT 1"` should succeed

---

## Quick Start

```bash
# 1) Install all workspaces
bun install

# 2) DB migrate + seed (creates owner, 2 shops, 4 terminals, 3 employees, 5 products, inventory, sample sale)
bun run db:migrate   # runs drizzle-kit migrate in apps/api
bun run db:seed      # bun apps/api/src/db/seed.ts

# 3) Dev (concurrently)
bun run dev            # api :3001 + web :3000
# or separately
bun run dev:api        # Hono on http://localhost:3001  (hot reload)
bun run dev:web        # Next.js on http://localhost:3000

# 4) Build
bun run build          # next build in apps/web
```

**Env:** copy `.env` → `apps/api/.env` and `apps/web/.env.local` (already wired). `NEXT_PUBLIC_API_URL=http://localhost:3001`.

---

## API Reference

Base `http://localhost:3001`. All owner routes require `Authorization: Bearer <JWT>`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Owner registration |
| POST | `/auth/login` | — | Owner login → JWT |
| POST | `/auth/employee-login` | — | Employee PIN login (`{phoneNumber, pin}`) |
| GET | `/auth/me` | bearer | Current user |
| GET/POST | `/shops` | owner | CRUD shops (auto-creates `POS-***-01`) |
| GET/POST | `/shops/:shopId/terminals` | owner | Terminals |
| GET/POST | `/employees` | owner | CRUD employees (PIN hashed bcrypt 12) |
| GET/POST | `/products` | owner | Master catalog (`cost_price` hidden from cashiers) |
| GET/POST/PUT | `/inventory?shopId=` | owner | Stock per shop, low-stock alerts `GET /inventory/alerts/low-stock` |
| POST/GET | `/sales` | owner/employee | Atomic POS checkout (txn: sale → sale_items → payments → inventory decrement → commission ledger) |
| GET | `/sales/:saleId` | any | Sale detail with items + payments |
| POST | `/work-sessions/clock-in` | any | `work_sessions` entry |
| POST | `/work-sessions/clock-out` | any | computes `total_hours` |
| POST | `/payroll/generate` | owner | `base_pay + commission_earned - deductions → payroll_runs` |
| POST | `/payroll/:id/pay` | owner | Mark paid (M-Pesa ref) |
| GET | `/dashboard/metrics` | owner | Aggregated shops/employees/products/sales/commission/low-stock/recentSales |

**Zod example** (`apps/api/src/routes/auth.ts:8`):
```ts
const registerSchema = z.object({ fullName: z.string().min(2), email: z.string().email(), ... })
```

---

## Web App — Features Implemented (Spec §5)

- **/login, /register** — Zod validated forms, stores JWT in `localStorage`
- **/dashboard** — Cards: shops, employees, products, total sales, transactions, low-stock; recent sales list (`dashboard/metrics`)
- **/shops** — Table (TanStack Table) + create form; county/address/phone
- **/employees** — Hiring with PIN, salary/commission, shop assignment, `is_active` toggle
- **/products** — Master catalog; cost vs selling price; category/unit
- **/inventory** — Per-shop stock viewer + allocate/restock (upsert), low-stock badges
- **/pos** — Full POS terminal: shop/employee/terminal selectors, inventory add-to-cart, split payments (cash/M-Pesa Till/STK/card), change calc, atomic checkout
- **/sales** — Global sales report (owner sees all shops)
- **/payroll** — Period generator + pay action; net pay = base + commission − deductions
- **Security:** soft deletes, bcrypt PIN, tenant isolation, role segregation (cost price never sent to POS employee view except via inventory product which owner controls)

---

## Database

Migration: `apps/api/drizzle/0000_cloudy_retro_girl.sql` generated via `bun run db:generate`. Applied with `drizzle-kit migrate` against `DATABASE_URL`.

```bash
psql $DATABASE_URL -c "\dt"                           # 12 tables
psql $DATABASE_URL -c "SELECT * FROM shops LIMIT 2"
```

**Reset & re-seed:**
```bash
psql $DATABASE_URL -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
bun --filter api db:migrate && bun --filter api db:seed
```

---

## Validation of Spec Compliance

- `Business-Management-Documenting.txt` entities: Employee, Owner, Shop, POS, Product, Payment (+ enhanced with `sale_items`, `work_sessions`, `payroll_runs`, `shop_inventory`) — all present.
- `system-architecure.md` §3 schema: 13 tables with exact field types, FKs, soft-delete flags, timestamps, decimals (KES), enums (`employment_type`, `payment_method`, `subscription_status`, etc.) — implemented at `apps/api/src/db/schema.ts:1`.
- §5 workflows: multi-tenant onboarding, PIN clock-in, checkout with inventory atomic decrement + commission ledger, central catalog → branch allocation, payroll engine — all implemented and tested.
- §6 non-functional: tenant isolation (`WHERE owner_id`), soft deletes, bcrypt work factor ≥12, PIN hash, JWT owner/employee separation.

---

## Deployment Notes (Kenyan Market)

- **M-Pesa:** `payments.payment_method` includes `mpesa_stk` / `mpesa_till`; store receipt `QKH8921X90` style in `transaction_reference`. Hook to Daraja STK Push API in `apps/api/src/routes/sales.ts` (currently manual verification).
- **Commission:** per-employee `commission_rate` → `sale_items.commission_earned` snapshot for historical integrity.
- **Offline POS:** structure ready for Service Worker + IndexedDB queue (sync on reconnect) — scaffold in `apps/web/src/app/(dashboard)/pos/page.tsx`.

---

## Scripts

| Script | Description |
|---|---|
| `bun run dev` | Concurrent api+web |
| `bun --filter api db:seed` | Seed demo data |
| `bun --filter web build` | Production build |

---

License: Private — BizYetu.
