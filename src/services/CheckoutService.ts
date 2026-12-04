import { Order } from '../models';
import { ConflictError, ValidationError } from '../errors';
import { InMemoryStore } from '../store/InMemoryStore';
import { CartService } from './CartService';
import { DiscountService } from './DiscountService';
import { calculateDiscount, calculateSubtotal } from './pricing';

export interface CheckoutResult {
  order: Order;
  /** True when this is a retry of an earlier request: the original order is returned. */
  replayed: boolean;
}

export class CheckoutService {
  constructor(
    private readonly store: InMemoryStore,
    private readonly carts: CartService,
    private readonly discounts: DiscountService,
  ) {}

  /**
   * Places an order from the user's cart.
   *
   * Every check runs before any state changes, so a failed checkout (empty cart,
   * bad code) leaves the cart, the codes and the order count as they were.
   * Node runs one request at a time here, so checking and then using a code
   * can't race; a real database would need a transaction for the same guarantee.
   *
   * Idempotency: if the client sends an idempotency key, a retry with the same key
   * (double-click, timeout + retry) returns the original order instead of placing
   * a second one or failing with "Cart is empty". Only successful checkouts are
   * recorded, so a request that failed can be fixed and retried with the same key.
   */
  checkout(userId: string, discountCode?: string, idempotencyKey?: string): CheckoutResult {
    const fingerprint = (discountCode ?? '').trim().toUpperCase();
    const recordKey = idempotencyKey ? `${userId}:${idempotencyKey}` : null;

    if (recordKey) {
      const previous = this.store.idempotency.get(recordKey);
      if (previous) {
        if (previous.fingerprint !== fingerprint) {
          throw new ConflictError('Idempotency-Key was already used with a different request');
        }
        const order = this.store.orders.find((o) => o.id === previous.orderId)!;
        return { order, replayed: true };
      }
    }

    const cart = this.carts.getCart(userId);
    if (cart.items.length === 0) throw new ValidationError('Cart is empty');

    const discount = discountCode ? this.discounts.validate(discountCode) : null;

    // Snapshot the lines so later cart changes can't alter the order.
    const items = cart.items.map((i) => ({ ...i }));
    const subtotalCents = calculateSubtotal(items);
    const discountCents = discount ? calculateDiscount(subtotalCents, discount.percent) : 0;

    // --- all checks passed; change state below ---
    const order: Order = {
      id: `ORD-${String(this.store.orderCount + 1).padStart(5, '0')}`,
      userId,
      items,
      subtotalCents,
      discountCode: discount?.code ?? null,
      discountCents,
      totalCents: subtotalCents - discountCents,
      createdAt: new Date(),
    };
    this.store.orders.push(order);
    if (discount) this.discounts.markUsed(discount, order.id);
    this.carts.clear(userId);
    if (recordKey) this.store.idempotency.set(recordKey, { fingerprint, orderId: order.id });
    return { order, replayed: false };
  }
}
