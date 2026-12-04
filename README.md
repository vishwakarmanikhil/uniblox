# Uniblox Store: Cart, Checkout & Nth-Order Discounts

[![CI](https://github.com/vishwakarmanikhil/uniblox/actions/workflows/ci.yml/badge.svg)](https://github.com/vishwakarmanikhil/uniblox/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Jest%20%2B%20Supertest-C21325?logo=jest&logoColor=white)

A TypeScript/Express API for an ecommerce store. Customers add items to a cart
and check out. Every **n-th order** in the store unlocks a **x% discount
code**, which an admin generates and any customer can use once at checkout.

- Backend: Node.js, TypeScript, Express 5, zod
- Storage: in memory (resets on restart)
- Tests: Jest + Supertest (unit tests for business logic + API integration tests)
- Extras: a small frontend at `/` and a Postman collection

## Setup

Requires Node.js 20+.

```bash
npm install
npm run dev          # start with auto-reload at http://localhost:3000
npm test             # run all tests
npm run test:coverage
npm run build && npm start   # compiled production build
```

Once it's running:

- **http://localhost:3000**: demo UI (shop + admin panel)
- **http://localhost:3000/docs**: interactive Swagger API docs (try every endpoint in the browser)
- **http://localhost:3000/openapi.json**: the raw OpenAPI 3 spec

### Docker

```bash
docker build -t uniblox-store .
docker run -p 3000:3000 -e NTH_ORDER=3 -e DISCOUNT_PERCENT=10 uniblox-store
```

The image is built in two stages: TypeScript is compiled in the first, and the final
image holds only production dependencies, `dist/` and `public/`. It runs as the
non-root `node` user and has a health check. CI builds the image and checks it starts.

### Deploy (Render)

[`render.yaml`](render.yaml) is a Render Blueprint: on render.com choose **New → Blueprint**,
pick this repo and click **Deploy**. Pushes to `main` redeploy automatically.

> **Note:** data is in memory, so it resets whenever the instance restarts. The free
> tier also sleeps after ~15 min idle (the first request then takes ~30-60s). This is
> expected for this assignment. A serverless host (Vercel/Lambda) would **not** work,
> because each request could hit a fresh instance with an empty store.

### Configuration (environment variables)

| Variable           | Default | Meaning                                                          |
|--------------------|---------|------------------------------------------------------------------|
| `NTH_ORDER`        | `3`     | Every n-th order unlocks one discount code                       |
| `DISCOUNT_PERCENT` | `10`    | Percentage off the cart subtotal                                 |
| `ADMIN_API_KEY`    | unset   | If set, admin routes need an `x-admin-key` header with this value |
| `PORT`             | `3000`  | HTTP port                                                        |

## How the discount works

1. Every order counts toward a store-wide counter.
2. When the counter reaches a multiple of `NTH_ORDER` (n, 2n, 3n...), one code is **unlocked**.
3. The admin calls `POST /api/admin/discount-codes` to generate it. This returns **409**
   if no unlocked code is waiting. If the admin waits, unlocked codes add up and none are lost.
4. A customer sends the code at checkout. It is checked (exists and unused), applied to
   the whole cart subtotal, and marked used. A code works **once**.
5. Orders that used a discount also count toward the next n-th order.

See [DECISIONS.md](DECISIONS.md) for why it works this way.

## API

All amounts are **integer cents** (`2499` = $24.99). Errors always look like
`{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`.

| Method | Path | Body | Description |
|---|---|---|---|
| GET    | `/api/products` | | List the catalogue |
| GET    | `/api/cart/:userId` | | Get a cart (with `subtotalCents`) |
| POST   | `/api/cart/:userId/items` | `{ "productId": "p1", "quantity": 2 }` | Add an item (adds to the quantity if already in the cart) |
| DELETE | `/api/cart/:userId/items/:productId` | | Remove an item |
| POST   | `/api/checkout/:userId` | `{ "discountCode": "SAVE10-..." }` (optional) | Place an order. Optional `Idempotency-Key` header |
| GET    | `/api/admin/discount-codes/status` | | Order count, unlocked/generated codes, orders until next |
| POST   | `/api/admin/discount-codes` | | Generate a code (201) or 409 if none is unlocked |
| GET    | `/api/admin/stats` | | Items purchased, revenue, discount codes, total discounts |

Status codes: `400` validation / bad or used code / empty cart, `404` unknown
product or route, `409` code not unlocked yet or Idempotency-Key reused with a
different request, `401` wrong admin key.

### Safe retries (Idempotency-Key)

Checkout accepts an optional `Idempotency-Key` header (e.g. a UUID). Sending the
same key again returns the **original order** with `200` and
`Idempotent-Replayed: true` rather than placing a second order. The same key
with a different discount code gets `409`. The demo frontend sends a key on every
checkout.

### Example session (curl, `NTH_ORDER=3`)

```bash
API=http://localhost:3000/api
for u in a b c; do
  curl -s -X POST $API/cart/$u/items -H 'Content-Type: application/json' -d '{"productId":"p2","quantity":1}'
  curl -s -X POST $API/checkout/$u   -H 'Content-Type: application/json' -d '{}'
done

curl -s -X POST $API/admin/discount-codes        # => { "code": "SAVE10-1A2B3C4D", ... }

curl -s -X POST $API/cart/d/items -H 'Content-Type: application/json' -d '{"productId":"p4","quantity":1}'
curl -s -X POST $API/checkout/d   -H 'Content-Type: application/json' -d '{"discountCode":"SAVE10-1A2B3C4D"}'

curl -s $API/admin/stats
```

### Swagger / OpenAPI

The spec is written by hand in [`src/http/openapi.ts`](src/http/openapi.ts). A test
(`tests/integration/openapi.test.ts`) calls every documented operation, so the docs
can't list a route the app doesn't have.

### Postman

Import [`postman_collection.json`](postman_collection.json). The *Generate discount code*
request saves the new code into the `{{discountCode}}` variable, which the
*Checkout with discount code* request uses.

## Project structure

```
src/
  config.ts            env-driven settings (n, x%)
  container.ts         creates the store and services in one place
  app.ts / server.ts   Express app factory / process entry point
  models/              domain types (Product, Cart, Order, DiscountCode)
  errors/              typed errors -> HTTP status codes
  store/               InMemoryStore + seed products
  services/            business logic (no Express code here)
    pricing.ts           subtotal & discount maths
    CartService.ts       add/remove/get cart
    DiscountService.ts   nth-order rule, generate, validate
    CheckoutService.ts   all checks first, then place the order
    StatsService.ts      admin report
  http/                routes (thin controllers), zod validation, middleware, OpenAPI spec
public/index.html      demo frontend (vanilla JS)
tests/unit/            service & pricing tests
tests/integration/     Supertest API tests
```

## Assumptions & limitations

- `userId` in the URL stands in for login; there is no authentication.
- One discount code per checkout; it applies to the whole cart.
- No stock/inventory or payment step; checkout means the order is placed.
- Data is in memory and resets on restart. Safe because Node runs one request
  at a time; see DECISIONS.md for what a database would need.
