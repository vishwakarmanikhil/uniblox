import { buildServices, placeOrders } from '../helpers';

describe('StatsService', () => {
  it('is all zeros on a fresh store', () => {
    expect(buildServices().stats.getStats()).toEqual({
      orderCount: 0,
      itemsPurchased: 0,
      revenueCents: 0,
      totalDiscountCents: 0,
      discountCodes: [],
    });
  });

  it('adds up items, revenue (after discount), discounts and code status', () => {
    const s = buildServices();
    placeOrders(s, 3); // 3 x 1000
    const used = s.discounts.generate();
    s.carts.addItem('u1', 'p2', 4); // 10200, 10% off -> 1020 discount
    s.checkout.checkout('u1', used.code);
    placeOrders(s, 2); // orders 5, 6 -> 2000
    const unused = s.discounts.generate();

    const stats = s.stats.getStats();
    expect(stats).toMatchObject({
      orderCount: 6,
      itemsPurchased: 3 + 4 + 2,
      revenueCents: 3000 + 9180 + 2000,
      totalDiscountCents: 1020,
    });
    expect(stats.discountCodes).toEqual([
      expect.objectContaining({ code: used.code, status: 'used', usedByOrderId: 'ORD-00004' }),
      expect.objectContaining({ code: unused.code, status: 'available', usedByOrderId: null }),
    ]);
  });
});
