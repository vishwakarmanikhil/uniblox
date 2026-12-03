/**
 * Domain types. All monetary values are integer cents to avoid floating
 * point rounding errors (e.g. 0.1 + 0.2 !== 0.3).
 */

export interface Product {
  id: string;
  name: string;
  priceCents: number;
}

export interface CartItem {
  productId: string;
  name: string;
  /** Unit price captured from the catalogue when the item was added. */
  unitPriceCents: number;
  quantity: number;
}

export interface Cart {
  userId: string;
  items: CartItem[];
}

export interface Order {
  id: string;
  userId: string;
  items: CartItem[];
  subtotalCents: number;
  discountCode: string | null;
  discountCents: number;
  totalCents: number;
  createdAt: Date;
}

export interface DiscountCode {
  code: string;
  percent: number;
  /** The order number (1-based, store-wide) whose placement unlocked this code. */
  unlockedByOrderNumber: number;
  createdAt: Date;
  usedByOrderId: string | null;
}
