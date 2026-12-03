import { Product } from '../models';

/** Demo catalogue. Prices live on the server so clients can't set their own price. */
export const SEED_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Wireless Mouse', priceCents: 2499 },
  { id: 'p2', name: 'Mechanical Keyboard', priceCents: 8999 },
  { id: 'p3', name: 'USB-C Hub', priceCents: 3450 },
  { id: 'p4', name: '27" Monitor', priceCents: 22900 },
  { id: 'p5', name: 'Laptop Stand', priceCents: 1999 },
];
