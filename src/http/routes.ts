import { Router } from 'express';
import { Container } from '../container';
import { calculateSubtotal } from '../services/pricing';
import { Cart } from '../models';
import { addItemSchema, checkoutSchema, idempotencyKeySchema, parse, userIdSchema } from './validation';
import { adminGuard } from './middleware';

/**
 * Controllers are thin: parse input, call one service method, shape the response.
 * Business rules live in the services.
 */
export function buildRoutes(c: Container, adminApiKey?: string): Router {
  const router = Router();
  const withSubtotal = (cart: Cart) => ({ ...cart, subtotalCents: calculateSubtotal(cart.items) });

  // ----- Catalogue -----
  router.get('/products', (_req, res) => {
    res.json([...c.store.products.values()]);
  });

  // ----- Cart -----
  router.get('/cart/:userId', (req, res) => {
    const userId = parse(userIdSchema, req.params.userId);
    res.json(withSubtotal(c.carts.getCart(userId)));
  });

  router.post('/cart/:userId/items', (req, res) => {
    const userId = parse(userIdSchema, req.params.userId);
    const { productId, quantity } = parse(addItemSchema, req.body ?? {});
    res.status(201).json(withSubtotal(c.carts.addItem(userId, productId, quantity)));
  });

  router.delete('/cart/:userId/items/:productId', (req, res) => {
    const userId = parse(userIdSchema, req.params.userId);
    res.json(withSubtotal(c.carts.removeItem(userId, req.params.productId)));
  });

  // ----- Checkout -----
  router.post('/checkout/:userId', (req, res) => {
    const userId = parse(userIdSchema, req.params.userId);
    const { discountCode } = parse(checkoutSchema, req.body ?? {});
    const idempotencyKey = parse(idempotencyKeySchema, req.header('Idempotency-Key'));
    const { order, replayed } = c.checkout.checkout(userId, discountCode, idempotencyKey);
    // A retry returns the original order with 200 instead of 201, plus a header saying so.
    if (replayed) res.setHeader('Idempotent-Replayed', 'true');
    res.status(replayed ? 200 : 201).json(order);
  });

  // ----- Admin -----
  const admin = Router();
  admin.use(adminGuard(adminApiKey));

  admin.get('/discount-codes/status', (_req, res) => {
    res.json(c.discounts.getStatus());
  });

  admin.post('/discount-codes', (_req, res) => {
    res.status(201).json(c.discounts.generate());
  });

  admin.get('/stats', (_req, res) => {
    res.json(c.stats.getStats());
  });

  router.use('/admin', admin);
  return router;
}
