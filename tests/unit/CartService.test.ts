import { buildServices } from '../helpers';
import { NotFoundError, ValidationError } from '../../src/errors';

describe('CartService', () => {
  it('starts with an empty cart', () => {
    const { carts } = buildServices();
    expect(carts.getCart('u1').items).toEqual([]);
  });

  it('adds an item using the server-side price', () => {
    const { carts } = buildServices();
    const cart = carts.addItem('u1', 'p2', 2);
    expect(cart.items).toEqual([
      { productId: 'p2', name: 'Keyboard', unitPriceCents: 2550, quantity: 2 },
    ]);
  });

  it('merges quantity when the same product is added again', () => {
    const { carts } = buildServices();
    carts.addItem('u1', 'p1', 1);
    const cart = carts.addItem('u1', 'p1', 4);
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(5);
  });

  it('keeps carts separate per user', () => {
    const { carts } = buildServices();
    carts.addItem('u1', 'p1', 1);
    expect(carts.getCart('u2').items).toHaveLength(0);
  });

  it.each([0, -1, 1.5, NaN])('rejects invalid quantity %p', (qty) => {
    const { carts } = buildServices();
    expect(() => carts.addItem('u1', 'p1', qty)).toThrow(ValidationError);
  });

  it('rejects unknown products', () => {
    const { carts } = buildServices();
    expect(() => carts.addItem('u1', 'nope', 1)).toThrow(NotFoundError);
  });

  it('removes an item, and 404s when it is not in the cart', () => {
    const { carts } = buildServices();
    carts.addItem('u1', 'p1', 1);
    expect(carts.removeItem('u1', 'p1').items).toHaveLength(0);
    expect(() => carts.removeItem('u1', 'p1')).toThrow(NotFoundError);
  });
});
