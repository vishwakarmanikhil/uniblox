import { randomBytes } from 'node:crypto';
import { DiscountCode } from '../models';
import { ConflictError, ValidationError } from '../errors';
import { InMemoryStore } from '../store/InMemoryStore';
import { StoreConfig } from '../config';

export interface DiscountStatus {
  nthOrder: number;
  discountPercent: number;
  orderCount: number;
  /** Codes unlocked so far: floor(orderCount / n). */
  codesEarned: number;
  codesGenerated: number;
  canGenerate: boolean;
  /** Orders still needed before the next code is unlocked. */
  ordersUntilNextCode: number;
}

/**
 * The nth-order discount rule.
 *
 * Every n-th order in the store (n, 2n, 3n, ...) unlocks one code. An admin
 * turns an unlocked code into a real code with generate(). Unlocked codes
 * that haven't been generated yet add up, so nothing is lost if the admin
 * waits. Each code is single-use and can be used by any customer.
 */
export class DiscountService {
  constructor(
    private readonly store: InMemoryStore,
    private readonly config: StoreConfig,
  ) {}

  getStatus(): DiscountStatus {
    const { nthOrder, discountPercent } = this.config;
    const orderCount = this.store.orderCount;
    const codesEarned = Math.floor(orderCount / nthOrder);
    const codesGenerated = this.store.discountCodes.size;
    return {
      nthOrder,
      discountPercent,
      orderCount,
      codesEarned,
      codesGenerated,
      canGenerate: codesGenerated < codesEarned,
      ordersUntilNextCode: nthOrder - (orderCount % nthOrder),
    };
  }

  /** Admin action: creates a code if one is unlocked and not yet generated, else 409. */
  generate(): DiscountCode {
    const status = this.getStatus();
    if (!status.canGenerate) {
      throw new ConflictError(
        `No discount code available. ${status.ordersUntilNextCode} more order(s) needed.`,
      );
    }
    const discount: DiscountCode = {
      code: this.newCodeString(),
      percent: this.config.discountPercent,
      // Which order unlocked this code: the 1st code comes from order n, the 2nd from 2n, ...
      unlockedByOrderNumber: (status.codesGenerated + 1) * this.config.nthOrder,
      createdAt: new Date(),
      usedByOrderId: null,
    };
    this.store.discountCodes.set(discount.code, discount);
    return discount;
  }

  /** Returns the code if it exists and is unused; throws ValidationError otherwise. */
  validate(rawCode: string): DiscountCode {
    const code = rawCode.trim().toUpperCase();
    const discount = this.store.discountCodes.get(code);
    if (!discount) throw new ValidationError(`Discount code "${rawCode}" is invalid`);
    if (discount.usedByOrderId) {
      throw new ValidationError(`Discount code "${rawCode}" has already been used`);
    }
    return discount;
  }

  markUsed(discount: DiscountCode, orderId: string): void {
    discount.usedByOrderId = orderId;
  }

  listCodes(): DiscountCode[] {
    return [...this.store.discountCodes.values()];
  }

  private newCodeString(): string {
    // Generate random codes until one isn't already taken (clashes are rare).
    let code: string;
    do {
      code = `SAVE${this.config.discountPercent}-${randomBytes(4).toString('hex').toUpperCase()}`;
    } while (this.store.discountCodes.has(code));
    return code;
  }
}
