import { Order } from '../models';
import { ValidationError } from '../errors';
import { InMemoryStore } from '../store/InMemoryStore';
import { CartService } from './CartService';
import { DiscountService } from './DiscountService';
import { calculateDiscount, calculateSubtotal } from './pricing';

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
   */
  checkout(userId: string, discountCode?: string): Order {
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
    return order;
  }
}
