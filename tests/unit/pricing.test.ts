import { calculateDiscount, calculateSubtotal } from '../../src/services/pricing';

describe('calculateSubtotal', () => {
  it('sums unit price * quantity', () => {
    expect(
      calculateSubtotal([
        { productId: 'a', name: 'A', unitPriceCents: 1000, quantity: 2 },
        { productId: 'b', name: 'B', unitPriceCents: 250, quantity: 3 },
      ]),
    ).toBe(2750);
  });

  it('is 0 for an empty list', () => {
    expect(calculateSubtotal([])).toBe(0);
  });
});

describe('calculateDiscount', () => {
  it('applies the percentage', () => {
    expect(calculateDiscount(10000, 10)).toBe(1000);
  });

  it('rounds to the nearest cent', () => {
    expect(calculateDiscount(1999, 10)).toBe(200); // 199.9 -> 200
    expect(calculateDiscount(1994, 10)).toBe(199); // 199.4 -> 199
  });

  it('never exceeds the subtotal and handles 0%', () => {
    expect(calculateDiscount(500, 100)).toBe(500);
    expect(calculateDiscount(500, 0)).toBe(0);
  });
});
