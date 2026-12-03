import { InMemoryStore } from '../store/InMemoryStore';

export interface StoreStats {
  orderCount: number;
  itemsPurchased: number;
  /** Revenue actually collected, i.e. after discounts. */
  revenueCents: number;
  totalDiscountCents: number;
  discountCodes: {
    code: string;
    percent: number;
    status: 'used' | 'available';
    usedByOrderId: string | null;
    unlockedByOrderNumber: number;
  }[];
}

export class StatsService {
  constructor(private readonly store: InMemoryStore) {}

  getStats(): StoreStats {
    let itemsPurchased = 0;
    let revenueCents = 0;
    let totalDiscountCents = 0;
    for (const order of this.store.orders) {
      itemsPurchased += order.items.reduce((n, i) => n + i.quantity, 0);
      revenueCents += order.totalCents;
      totalDiscountCents += order.discountCents;
    }
    return {
      orderCount: this.store.orderCount,
      itemsPurchased,
      revenueCents,
      totalDiscountCents,
      discountCodes: [...this.store.discountCodes.values()].map((d) => ({
        code: d.code,
        percent: d.percent,
        status: d.usedByOrderId ? 'used' : 'available',
        usedByOrderId: d.usedByOrderId,
        unlockedByOrderNumber: d.unlockedByOrderNumber,
      })),
    };
  }
}
