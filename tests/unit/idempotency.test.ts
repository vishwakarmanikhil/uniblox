import { buildServices, placeOrders } from '../helpers';
import { ConflictError } from '../../src/errors';

describe('CheckoutService idempotency', () => {
  it('a retry with the same key returns the original order, not a new one', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    const first = s.checkout.checkout('u1', undefined, 'key-1');
    const retry = s.checkout.checkout('u1', undefined, 'key-1');

    expect(first.replayed).toBe(false);
    expect(retry).toEqual({ order: first.order, replayed: true });
    expect(s.store.orderCount).toBe(1);
  });

  it('a retry with a discount code does not fail with "already used"', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const { code } = s.discounts.generate();
    s.carts.addItem('u1', 'p1', 1);
    const first = s.checkout.checkout('u1', code, 'key-1');
    const retry = s.checkout.checkout('u1', code.toLowerCase(), 'key-1');
    expect(retry.order.id).toBe(first.order.id);
    expect(s.stats.getStats().totalDiscountCents).toBe(100);
  });

  it('rejects the same key with a different request', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const { code } = s.discounts.generate();
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1', undefined, 'key-1');
    s.carts.addItem('u1', 'p1', 1);
    expect(() => s.checkout.checkout('u1', code, 'key-1')).toThrow(ConflictError);
  });

  it('different keys place separate orders', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1', undefined, 'key-1');
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1', undefined, 'key-2');
    expect(s.store.orderCount).toBe(2);
  });

  it('keys are per user, so two users with the same key both get orders', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    s.carts.addItem('u2', 'p1', 1);
    s.checkout.checkout('u1', undefined, 'same');
    expect(s.checkout.checkout('u2', undefined, 'same').replayed).toBe(false);
    expect(s.store.orderCount).toBe(2);
  });

  it('a failed checkout is not recorded, so a fixed retry with the same key works', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    expect(() => s.checkout.checkout('u1', 'BOGUS', 'key-1')).toThrow();
    const ok = s.checkout.checkout('u1', undefined, 'key-1');
    expect(ok.replayed).toBe(false);
  });

  it('without a key, a second checkout fails because the cart is now empty', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1');
    expect(() => s.checkout.checkout('u1')).toThrow(/Cart is empty/);
  });
});
