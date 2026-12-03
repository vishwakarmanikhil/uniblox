import { StoreConfig, loadConfig } from './config';
import { InMemoryStore } from './store/InMemoryStore';
import { SEED_PRODUCTS } from './store/seed';
import { CartService } from './services/CartService';
import { DiscountService } from './services/DiscountService';
import { CheckoutService } from './services/CheckoutService';
import { StatsService } from './services/StatsService';

/**
 * Creates the store and all services in one place (manual dependency injection).
 * Tests call this with their own config to get a fresh, isolated app.
 */
export function buildContainer(config: StoreConfig = loadConfig()) {
  const store = new InMemoryStore(SEED_PRODUCTS);
  const carts = new CartService(store);
  const discounts = new DiscountService(store, config);
  const checkout = new CheckoutService(store, carts, discounts);
  const stats = new StatsService(store);
  return { config, store, carts, discounts, checkout, stats };
}

export type Container = ReturnType<typeof buildContainer>;
