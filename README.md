# Yindii - Backend Interview Challenge

## About me

**Thibaut** - Student in computer engineering (4th year) at CESI.
This project is my submission for the Yindii backend technical interview. It's built on a Strapi v5 backend that manages an anti-food-waste app (stores, meals, orders, stock management).

## Tech Stack

- **Strapi** v5.9.0 (TypeScript)
- **SQLite** (better-sqlite3)
- **Node.js** v22+
- **node-cron** for scheduled tasks

## Quick Start

```bash
# Install dependencies
npm install

# Start in dev mode (auto-seeds the database on first launch)
npm run develop
```

Strapi will be available at **http://localhost:1337**

## Login Credentials

### Admin Panel (http://localhost:1337/admin)

| Email | Password |
|---|---|
| admin@yindii.com | Admin1234! |

> The admin account is created manually after first launch via the registration page. The seed **does not** create it automatically.

### API Users

| Username | Email | Password | Store |
|---|---|---|---|
| thibaut | thibaut@yindii.com | Test1234! | Pilot |
| jay | jay@yindii.com | Test1234! | Yindii |
| shahabas | shahabas@yindii.com | Test1234! | Cesi |

Login via:
```
POST /api/auth/local
{ "identifier": "thibaut@yindii.com", "password": "Test1234!" }
```

## Seed Data

The database is automatically populated on first boot (`src/seed.ts`). It creates:

- **3 stores**: Pilot (enabled), Yindii (enabled), Cesi (disabled)
- **3 store categories**: Restaurants, Street Food, Campus
- **15 meals** with images from Unsplash
- **4 meal categories**: Thai Classics, Desserts, Drinks, Healthy
- **3 users** linked to their stores
- **22 orders** with mixed statuses
- **9 stock events**

If data already exists, the seed is skipped.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/orders/recent | Recent orders (< 48h, paginated) |
| GET | /api/orders/recent?page=1&pageSize=5 | With pagination params |
| GET | /api/orders/history | Order history (> 48h, paginated) |
| GET | /api/meals | All meals |
| GET | /api/meal-categories?populate=meals | Categories with linked meals |
| GET | /api/stores?populate=store_manager | Stores with their managers |
| GET | /api/stock-events | Stock events |

---

# Dev Documentation

Quick notes on everything I changed, why, and how I tested it.

---

## Task 1 - Pagination on orders/recent and orders/history

### The problem
The `recent` and `history` endpoints were returning ALL orders at once. No limit, no paging. If there were thousands of orders it would just dump everything.

### What I changed

**`src/api/order/controllers/order.ts`:**
- Added `page` and `pageSize` from the query params (defaults: page 1, 10 items)
- Extracted the `where` clause into a variable so I can reuse it for `count()` and `findMany()`
- Added `count()` to know how many orders match in total (needed for page count)
- Added `limit` and `offset` to the query so we only fetch what the current page needs
- Changed the return to include `meta.pagination` with page, pageSize, pageCount and total
- Same logic in both `recent` and `history` since they work the same way

**Created `src/api/order/routes/custom-order.ts`:**
- Strapi's core router only generates standard CRUD routes (find, findOne, create, update, delete)
- `recent` and `history` are custom methods so they need their own route file
- I created it next to the core router, which is the standard Strapi way

### How I tested

1. Started Strapi
2. Enabled `recent` and `history` permissions in Settings > Roles > Public
3. Hit the endpoints:

```
GET /api/orders/recent
GET /api/orders/history?page=2&pageSize=5
```

Both return the right pagination format with `data` + `meta.pagination`.

---

## Task 2 - Only enabled meals and stores should create recurring stock events

### The problem
`createRecurringStockEvents()` in the meal service was creating stock events for every meal with `recurring_stock > 0`, regardless of whether the meal was disabled or its store was turned off.

On top of that, the `bootstrap()` methods in meal and cart services were never getting called from `src/index.ts`, so the cron jobs were never actually running.

### What I changed

**`src/api/meal/services/meal.ts`:**
- Added `available_to_purchase: true` in the where clause to skip disabled meals
- Added `populate: { store: true }` so I can check the store's status
- After the query, `.filter()` to keep only meals whose store is enabled (can't do nested relation filters in strapi's db.query)

**`src/index.ts`:**
- Wired up `meal.bootstrap()` and `cart.bootstrap()` so the crons actually start on boot

### How I tested

1. Created test data: 2 stores (one enabled, one disabled), 4 meals with different available/recurring combinations
2. Triggered stock event creation manually at startup
3. Checked `/api/stock-events` -- only 2 events were created, both for available meals in the enabled store

---

## Task 3 - Prevent order number duplicates (last 4 digits, same store, same day)

### The problem
The order number was generated randomly with no uniqueness check. Two orders at the same store on the same day could easily end up with the same last 4 digits.

### What I changed

**`src/api/cart/services/cart.ts` -- `createOrderFromCart`:**
- Replaced the random generation with a `do...while` loop
- Generate a number, check with `count()` if any order in the same store today already ends with the same 4 digits
- If there's a conflict, try again. If not, break

I used `count()` instead of `findMany()` because I only need to know if a conflict exists, not fetch the actual orders. It's cheaper since the DB returns a single number instead of full rows. Also `$endsWith` does the comparison at DB level, not in JS.

With 10,000 possible combinations (0000-9999) the loop almost never runs more than once.

---

## Task 4 - Orders stuck on 'created' when payment isn't made

### What's going on

The code used `setTimeout(15 min)` to transition unpaid orders to 'timeout'. The problem: setTimeout lives in RAM. If Strapi restarts (crash, deploy, file change in dev mode), the timer is gone and the order stays stuck on 'created' forever.

In dev mode Strapi restarts on every file save, so the timer basically never survives.

### What I changed

**Removed setTimeout from `src/api/cart/services/cart.ts`**

**Created timeout logic in `src/api/order/services/order.ts`:**
- `timeoutExpiredOrders()` queries all orders where status is 'created' and createdAt is older than 15 minutes, then flips them to 'timeout'
- `bootstrap()` schedules a cron to run this every minute

**Updated `src/index.ts`:**
- Added `order.bootstrap()` so the cron actually starts

Why a cron: it's the same pattern already used in the project (cart cleanup, recurring stock), crons restart with strapi so they can't get lost, and it catches up immediately if strapi was down for a while.

---

## Task 5 - Meal categories with listing API and pagination

### What was needed
A new content type for meal categories, linked to meals with a many-to-many relation, with a basic listing API.

### What I did

**Created `src/api/meal-category/` (4 files):**
- `schema.json` with name (required), description, and manyToMany to meals
- Standard controller, service and router (copy of store-category's structure)

**Modified `src/api/meal/content-types/meal/schema.json`:**
- Added the inverse side of the relation (`meal_categories` with `mappedBy: "meals"`)

No custom pagination code needed here. Strapi's default CRUD handles it natively with `?pagination[page]=1&pagination[pageSize]=10`.

### How I tested

1. Restarted Strapi
2. Enabled find/findOne for meal-category in the public role
3. `GET /api/meal-categories?populate=meals` returns categories with their associated meals

---

## Task 6 - Mock data (seed)

For this task I used **Claude Code** to help me write the seed script, since there's a lot of repetitive entity creation (15 meals, 22 orders, images, etc.) and I didn't want to spend 2 hours copy-pasting. The data structure, choices and reasoning are mine -- which stores, which meals, why certain things are disabled, etc.

### The problem
The database was empty. You can't demo pagination, filtering, or the timeout cron without actual data.

### What I created

`src/seed.ts` -- called from bootstrap, runs once (skips if stores already exist).

| What | Count | Details |
|---|---|---|
| Store categories | 3 | Restaurants, Street Food, Campus |
| Stores | 3 | Pilot (enabled), Yindii (enabled), Cesi (disabled) |
| Meal categories | 4 | Thai Classics, Desserts, Drinks, Healthy |
| Meals | 15 | 5 Pilot + 6 Yindii + 4 Cesi, 2 are unavailable |
| Users | 3 | thibaut, jay, shahabas (password: Test1234!) |
| Orders | 22 | Mixed statuses across all users |
| Stock events | 9 | Only for available meals in enabled stores |

Images are pulled from Unsplash and uploaded to Strapi's media library. If downloads fail, a tiny placeholder is used instead so the seed doesn't crash.

### Why these specific choices

- Cesi is disabled so task 2 filtering has something to exclude
- 2 meals are marked unavailable to make sure stock events skip them
- 22 orders give us 2+ pages in history (with pageSize=10)
- 2 orders are "created" with dates >15min ago so the timeout cron catches them immediately on startup

### Bonus fix found during testing

`strapi.db.query()` in v5 returns both draft and published rows by default. My custom `recent()` and `history()` controllers were getting duplicates because of this. Added `publishedAt: { $notNull: true }` to both where clauses to fix it.

### Test results

```
Stores: 3 -- Pilot (enabled), Yindii (enabled), Cesi (disabled)
Meals: 15
Meal categories: 4 with correct many-to-many links
Recent orders: 1 (only the one within 48h that isn't timeout)
History orders: 17 across 2 pages (22 - 5 timeouts = 17)
Stock events: 9 (only for purchasable meals in enabled stores)
All 3 users login successfully
```

The timeout cron (task 4) caught the 2 old "created" orders on startup and turned them into "timeout" -- that's how we went from 22 to 17 non-timeout orders in history.
