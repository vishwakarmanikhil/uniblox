import { CartItem } from '../models';

/** Sum of unitPrice * quantity across all lines, in cents. */
export function calculateSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

/**
 * Discount in cents for a percentage off a subtotal.
 * Rounded to the nearest cent (half up); it can never be more than the subtotal.
 */
export function calculateDiscount(subtotalCents: number, percent: number): number {
  if (percent <= 0) return 0;
  const discount = Math.round((subtotalCents * percent) / 100);
  return Math.min(discount, subtotalCents);
}
