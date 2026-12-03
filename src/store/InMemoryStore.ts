import { Cart, DiscountCode, Order, Product } from '../models';

/**
 * Process-local data store. Everything lives in Maps/arrays and is lost on
 * restart, which the brief explicitly allows.
 *
 * Services receive the store through their constructor instead of importing a
 * singleton, so tests can create a fresh store per test and a database-backed
 * implementation could replace this one later.
 */
export class InMemoryStore {
  readonly products = new Map<string, Product>();
  readonly carts = new Map<string, Cart>();
  readonly orders: Order[] = [];
  readonly discountCodes = new Map<string, DiscountCode>();

  constructor(seedProducts: Product[] = []) {
    for (const p of seedProducts) this.products.set(p.id, p);
  }

  /** Number of orders placed so far; also the "order number" of the latest order. */
  get orderCount(): number {
    return this.orders.length;
  }
}
