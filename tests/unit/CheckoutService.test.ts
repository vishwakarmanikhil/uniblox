import { buildServices, placeOrders } from '../helpers';
import { ValidationError } from '../../src/errors';

describe('CheckoutService', () => {
  it('rejects checkout of an empty cart', () => {
    const s = buildServices();
    expect(() => s.checkout.checkout('u1')).toThrow(ValidationError);
    expect(s.store.orderCount).toBe(0);
  });

  it('places an order without a discount and clears the cart', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 2);
    s.carts.addItem('u1', 'p2', 1);
    const { order } = s.checkout.checkout('u1');
    expect(order).toMatchObject({
      id: 'ORD-00001',
      userId: 'u1',
      subtotalCents: 4550,
      discountCents: 0,
      totalCents: 4550,
      discountCode: null,
    });
    expect(s.carts.getCart('u1').items).toHaveLength(0);
  });

  it('applies a valid discount code and marks it used', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const d = s.discounts.generate();

    s.carts.addItem('u1', 'p2', 2); // 5100
    const { order } = s.checkout.checkout('u1', d.code);
    expect(order).toMatchObject({ subtotalCents: 5100, discountCents: 510, totalCents: 4590 });
    expect(order.discountCode).toBe(d.code);
    expect(d.usedByOrderId).toBe(order.id);
  });

  it('a code cannot be used twice', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const { code } = s.discounts.generate();
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1', code);
    s.carts.addItem('u2', 'p1', 1);
    expect(() => s.checkout.checkout('u2', code)).toThrow(/already been used/);
  });

  it('an invalid code fails checkout and leaves everything as it was', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    expect(() => s.checkout.checkout('u1', 'BOGUS')).toThrow(ValidationError);
    expect(s.store.orderCount).toBe(0);
    expect(s.carts.getCart('u1').items).toHaveLength(1);
  });

  it('order items do not change if the cart is changed afterwards', () => {
    const s = buildServices();
    s.carts.addItem('u1', 'p1', 1);
    const { order } = s.checkout.checkout('u1');
    s.carts.addItem('u1', 'p1', 5);
    expect(order.items[0].quantity).toBe(1);
  });

  it('discounted orders also count towards the next nth order', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const { code } = s.discounts.generate();
    s.carts.addItem('u1', 'p1', 1);
    s.checkout.checkout('u1', code); // order 4
    placeOrders(s, 2); // orders 5, 6
    expect(s.discounts.getStatus().canGenerate).toBe(true);
  });
});
