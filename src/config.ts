/**
 * Runtime configuration for the discount system.
 *
 * NTH_ORDER: every n-th order placed in the store makes one new discount code
 *            available for an admin to generate.
 * DISCOUNT_PERCENT: the percentage taken off the cart subtotal when a code is used.
 *
 * Both can be overridden with environment variables.
 */
export interface StoreConfig {
  nthOrder: number;
  discountPercent: number;
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

export function loadConfig(): StoreConfig {
  const config = {
    nthOrder: readPositiveInt('NTH_ORDER', 3),
    discountPercent: readPositiveInt('DISCOUNT_PERCENT', 10),
  };
  if (config.discountPercent > 100) {
    throw new Error('DISCOUNT_PERCENT cannot exceed 100');
  }
  return config;
}
