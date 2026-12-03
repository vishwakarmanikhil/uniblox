import { buildServices, placeOrders } from '../helpers';
import { ConflictError, ValidationError } from '../../src/errors';

describe('DiscountService - nth order eligibility (n = 3)', () => {
  it('cannot generate before the nth order', () => {
    const s = buildServices();
    placeOrders(s, 2);
    expect(s.discounts.getStatus()).toMatchObject({ canGenerate: false, ordersUntilNextCode: 1 });
    expect(() => s.discounts.generate()).toThrow(ConflictError);
  });

  it('can generate exactly at the nth order', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const code = s.discounts.generate();
    expect(code).toMatchObject({ percent: 10, unlockedByOrderNumber: 3, usedByOrderId: null });
    expect(code.code).toMatch(/^SAVE10-[0-9A-F]{8}$/);
  });

  it('only one code per nth order: a second generate fails', () => {
    const s = buildServices();
    placeOrders(s, 4);
    s.discounts.generate();
    expect(() => s.discounts.generate()).toThrow(ConflictError);
  });

  it('unlocks another code at 2n', () => {
    const s = buildServices();
    placeOrders(s, 3);
    s.discounts.generate();
    placeOrders(s, 3);
    expect(s.discounts.generate().unlockedByOrderNumber).toBe(6);
  });

  it('unlocked codes add up if the admin has not generated them yet', () => {
    const s = buildServices();
    placeOrders(s, 7); // orders 3 and 6 each unlock one
    expect(s.discounts.getStatus()).toMatchObject({ codesEarned: 2, codesGenerated: 0 });
    s.discounts.generate();
    s.discounts.generate();
    expect(() => s.discounts.generate()).toThrow(ConflictError);
  });

  it('respects a different n', () => {
    const s = buildServices({ nthOrder: 1, discountPercent: 25 });
    placeOrders(s, 1);
    expect(s.discounts.generate().percent).toBe(25);
  });
});

describe('DiscountService - validate', () => {
  it('accepts a valid unused code (case-insensitive, trimmed)', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const { code } = s.discounts.generate();
    expect(s.discounts.validate(`  ${code.toLowerCase()} `).code).toBe(code);
  });

  it('rejects unknown codes', () => {
    const s = buildServices();
    expect(() => s.discounts.validate('FAKE-123')).toThrow(ValidationError);
  });

  it('rejects used codes', () => {
    const s = buildServices();
    placeOrders(s, 3);
    const d = s.discounts.generate();
    s.discounts.markUsed(d, 'ORD-1');
    expect(() => s.discounts.validate(d.code)).toThrow(/already been used/);
  });
});
