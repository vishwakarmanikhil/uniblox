import request from 'supertest';
import { createApp } from '../../src/app';
import { buildContainer } from '../../src/container';

function newApp(adminApiKey?: string) {
  return createApp({ container: buildContainer({ nthOrder: 2, discountPercent: 10 }), adminApiKey });
}

async function buyOne(app: ReturnType<typeof newApp>, userId: string, discountCode?: string) {
  await request(app).post(`/api/cart/${userId}/items`).send({ productId: 'p1', quantity: 1 });
  return request(app).post(`/api/checkout/${userId}`).send(discountCode ? { discountCode } : {});
}

describe('Store API', () => {
  it('lists products', async () => {
    const res = await request(newApp()).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('adds to cart and returns the subtotal', async () => {
    const app = newApp();
    const res = await request(app).post('/api/cart/alice/items').send({ productId: 'p1', quantity: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ userId: 'alice', subtotalCents: 4998 });
  });

  it('validates the add-to-cart body', async () => {
    const app = newApp();
    const res = await request(app).post('/api/cart/alice/items').send({ productId: 'p1', quantity: -3 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('404s on an unknown product', async () => {
    const res = await request(newApp()).post('/api/cart/a/items').send({ productId: 'zzz', quantity: 1 });
    expect(res.status).toBe(404);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(newApp())
      .post('/api/cart/a/items')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects checkout of an empty cart', async () => {
    const res = await request(newApp()).post('/api/checkout/nobody').send({});
    expect(res.status).toBe(400);
  });

  it('runs the whole flow: orders -> generate code -> use code -> stats', async () => {
    const app = newApp();

    // No code yet.
    expect((await request(app).post('/api/admin/discount-codes')).status).toBe(409);

    await buyOne(app, 'alice');
    await buyOne(app, 'bob'); // 2nd order unlocks a code (n = 2)

    const status = await request(app).get('/api/admin/discount-codes/status');
    expect(status.body).toMatchObject({ orderCount: 2, canGenerate: true });

    const gen = await request(app).post('/api/admin/discount-codes');
    expect(gen.status).toBe(201);
    const code: string = gen.body.code;

    // Invalid code is rejected and the cart stays as it was.
    const bad = await buyOne(app, 'carol', 'NOT-A-CODE');
    expect(bad.status).toBe(400);

    const good = await request(app).post('/api/checkout/carol').send({ discountCode: code });
    expect(good.status).toBe(201);
    // The failed attempt left carol's cart (1 x p1 = 2499) as it was. 10% = 249.9 -> 250.
    expect(good.body).toMatchObject({ subtotalCents: 2499, discountCents: 250, totalCents: 2249 });

    // Reusing the code fails.
    const reuse = await buyOne(app, 'dave', code);
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.message).toMatch(/already been used/);

    const stats = await request(app).get('/api/admin/stats');
    expect(stats.body).toMatchObject({
      orderCount: 3,
      itemsPurchased: 3,
      revenueCents: 2499 * 2 + 2249,
      totalDiscountCents: 250,
    });
    expect(stats.body.discountCodes[0]).toMatchObject({ code, status: 'used' });
  });

  it('protects admin routes when an API key is set', async () => {
    const app = newApp('secret');
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    expect((await request(app).get('/api/admin/stats').set('x-admin-key', 'secret')).status).toBe(200);
  });

  it('replays a checkout sent again with the same Idempotency-Key', async () => {
    const app = newApp();
    await request(app).post('/api/cart/erin/items').send({ productId: 'p1', quantity: 1 });
    const send = () => request(app).post('/api/checkout/erin').set('Idempotency-Key', 'abc-123').send({});

    const first = await send();
    const retry = await send();
    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(retry.body.id).toBe(first.body.id);
    expect((await request(app).get('/api/admin/stats')).body.orderCount).toBe(1);
  });

  it('checkout works with no body and no Idempotency-Key header', async () => {
    const app = newApp();
    await request(app).post('/api/cart/finn/items').send({ productId: 'p1', quantity: 1 });
    expect((await request(app).post('/api/checkout/finn')).status).toBe(201);
  });

  it('rejects a malformed Idempotency-Key', async () => {
    const app = newApp();
    await request(app).post('/api/cart/erin/items').send({ productId: 'p1', quantity: 1 });
    const res = await request(app).post('/api/checkout/erin').set('Idempotency-Key', 'x'.repeat(200)).send({});
    expect(res.status).toBe(400);
  });

  it('404s on unknown routes', async () => {
    expect((await request(newApp()).get('/api/nope')).status).toBe(404);
  });
});
