import { Cart } from '../models';
import { NotFoundError, ValidationError } from '../errors';
import { InMemoryStore } from '../store/InMemoryStore';

export class CartService {
  constructor(private readonly store: InMemoryStore) {}

  /** Returns the user's cart, creating an empty one if needed. */
  getCart(userId: string): Cart {
    let cart = this.store.carts.get(userId);
    if (!cart) {
      cart = { userId, items: [] };
      this.store.carts.set(userId, cart);
    }
    return cart;
  }

  /**
   * Adds `quantity` of a product. If the product is already in the cart the
   * quantity is added to the existing line, so there is one line per product.
   */
  addItem(userId: string, productId: string, quantity: number): Cart {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new ValidationError('quantity must be a positive integer');
    }
    const product = this.store.products.get(productId);
    if (!product) throw new NotFoundError(`Product "${productId}" not found`);

    const cart = this.getCart(userId);
    const existing = cart.items.find((i) => i.productId === productId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.items.push({
        productId: product.id,
        name: product.name,
        unitPriceCents: product.priceCents,
        quantity,
      });
    }
    return cart;
  }

  /** Removes a product line from the cart entirely. */
  removeItem(userId: string, productId: string): Cart {
    const cart = this.getCart(userId);
    const index = cart.items.findIndex((i) => i.productId === productId);
    if (index === -1) throw new NotFoundError(`Product "${productId}" is not in the cart`);
    cart.items.splice(index, 1);
    return cart;
  }

  clear(userId: string): void {
    this.store.carts.set(userId, { userId, items: [] });
  }
}
