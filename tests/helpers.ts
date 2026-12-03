import { InMemoryStore } from '../src/store/InMemoryStore';
import { CartService } from '../src/services/CartService';
import { DiscountService } from '../src/services/DiscountService';
import { CheckoutService } from '../src/services/CheckoutService';
import { StatsService } from '../src/services/StatsService';
import { StoreConfig } from '../src/config';

export const TEST_PRODUCTS = [
  { id: 'p1', name: 'Mouse', priceCents: 1000 },
  { id: 'p2', name: 'Keyboard', priceCents: 2550 },
];

/** Builds a fresh, isolated set of services for each test. */
export function buildServices(config: StoreConfig = { nthOrder: 3, discountPercent: 10 }) {
  const store = new InMemoryStore(TEST_PRODUCTS);
  const carts = new CartService(store);
  const discounts = new DiscountService(store, config);
  const checkout = new CheckoutService(store, carts, discounts);
  const stats = new StatsService(store);
  return { store, carts, discounts, checkout, stats, config };
}

/** Places `count` simple orders (1 x p1 each) for distinct users. */
export function placeOrders(s: ReturnType<typeof buildServices>, count: number) {
  for (let i = 0; i < count; i++) {
    const user = `filler-${s.store.orderCount}`;
    s.carts.addItem(user, 'p1', 1);
    s.checkout.checkout(user);
  }
}
