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
  /**
   * Idempotency records for checkout, keyed by "userId:Idempotency-Key".
   * `fingerprint` records what was requested so a reused key with a different
   * request can be told apart from a genuine retry.
   */
  readonly idempotency = new Map<string, { fingerprint: string; orderId: string }>();

  constructor(seedProducts: Product[] = []) {
    for (const p of seedProducts) this.products.set(p.id, p);
  }

  /** Number of orders placed so far; also the "order number" of the latest order. */
  get orderCount(): number {
    return this.orders.length;
  }
}
