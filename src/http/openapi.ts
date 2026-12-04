/**
 * OpenAPI 3 description of the API, served at /openapi.json and shown with
 * Swagger UI at /docs. Written by hand; a test checks that every route in
 * the app is listed here.
 */

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const json = (ref: string) => ({ 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } });

const userIdParam = {
  name: 'userId',
  in: 'path',
  required: true,
  description: 'Customer identifier (there is no login; the id stands in for one).',
  schema: { type: 'string', example: 'alice' },
};

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Uniblox Store API',
    version: '1.0.0',
    description:
      'Cart and checkout with an nth-order discount system. Every n-th order in the store ' +
      'unlocks one x% discount code, which an admin generates and a customer can use once.\n\n' +
      'All money values are **integer cents** (`2499` = $24.99).',
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Catalogue' },
    { name: 'Cart' },
    { name: 'Checkout' },
    { name: 'Admin', description: 'Requires `x-admin-key` only if the server sets ADMIN_API_KEY.' },
  ],
  paths: {
    '/products': {
      get: {
        tags: ['Catalogue'],
        summary: 'List products',
        responses: {
          200: {
            description: 'All products',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Product' } } } },
          },
        },
      },
    },
    '/cart/{userId}': {
      get: {
        tags: ['Cart'],
        summary: "Get a user's cart",
        parameters: [userIdParam],
        responses: { 200: { description: 'The cart (empty if new)', content: json('Cart') } },
      },
    },
    '/cart/{userId}/items': {
      post: {
        tags: ['Cart'],
        summary: 'Add an item to the cart',
        description: 'If the product is already in the cart, the quantity is added to the existing line.',
        parameters: [userIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId'],
                properties: {
                  productId: { type: 'string', example: 'p1' },
                  quantity: { type: 'integer', minimum: 1, maximum: 1000, default: 1, example: 2 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Updated cart', content: json('Cart') },
          400: errorResponse('Invalid body'),
          404: errorResponse('Unknown product'),
        },
      },
    },
    '/cart/{userId}/items/{productId}': {
      delete: {
        tags: ['Cart'],
        summary: 'Remove a product line from the cart',
        parameters: [userIdParam, { name: 'productId', in: 'path', required: true, schema: { type: 'string', example: 'p1' } }],
        responses: {
          200: { description: 'Updated cart', content: json('Cart') },
          404: errorResponse('Product not in cart'),
        },
      },
    },
    '/checkout/{userId}': {
      post: {
        tags: ['Checkout'],
        summary: 'Place an order from the cart',
        description:
          'Checks the optional discount code (must exist and be unused) before applying it to the whole ' +
          'cart subtotal. Every check runs first, so a failed checkout changes nothing.\n\n' +
          'Send an `Idempotency-Key` to make retries safe: the same key returns the original order.',
        parameters: [
          userIdParam,
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            description: 'Unique id for this checkout attempt (e.g. a UUID), 1-128 printable ASCII characters.',
            schema: { type: 'string', example: '6f1c2c1e-8a4b-4c55-9d3e-0b1f6a7f2a10' },
          },
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: { type: 'object', properties: { discountCode: { type: 'string', example: 'SAVE10-1A2B3C4D' } } },
            },
          },
        },
        responses: {
          201: { description: 'Order placed', content: json('Order') },
          200: {
            description: 'Replay of an earlier request with the same Idempotency-Key (header `Idempotent-Replayed: true`)',
            content: json('Order'),
          },
          400: errorResponse('Empty cart, or discount code invalid / already used'),
          409: errorResponse('Idempotency-Key reused with a different request'),
        },
      },
    },
    '/admin/discount-codes/status': {
      get: {
        tags: ['Admin'],
        summary: 'Discount progress: orders so far, codes unlocked and generated',
        responses: { 200: { description: 'Status', content: json('DiscountStatus') }, 401: errorResponse('Bad admin key') },
      },
    },
    '/admin/discount-codes': {
      post: {
        tags: ['Admin'],
        summary: 'Generate a discount code if the nth-order condition is met',
        responses: {
          201: { description: 'New code', content: json('DiscountCode') },
          409: errorResponse('No code unlocked yet'),
          401: errorResponse('Bad admin key'),
        },
      },
    },
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Items purchased, revenue, discount codes and total discounts',
        responses: { 200: { description: 'Store stats', content: json('Stats') }, 401: errorResponse('Bad admin key') },
      },
    },
  },
  components: {
    securitySchemes: { adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: { code: { type: 'string', example: 'VALIDATION_ERROR' }, message: { type: 'string' } },
          },
        },
      },
      Product: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'p1' },
          name: { type: 'string', example: 'Wireless Mouse' },
          priceCents: { type: 'integer', example: 2499 },
        },
      },
      CartItem: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          name: { type: 'string' },
          unitPriceCents: { type: 'integer' },
          quantity: { type: 'integer' },
        },
      },
      Cart: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
          items: { type: 'array', items: { $ref: '#/components/schemas/CartItem' } },
          subtotalCents: { type: 'integer' },
        },
      },
      Order: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'ORD-00004' },
          userId: { type: 'string' },
          items: { type: 'array', items: { $ref: '#/components/schemas/CartItem' } },
          subtotalCents: { type: 'integer' },
          discountCode: { type: 'string', nullable: true },
          discountCents: { type: 'integer' },
          totalCents: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      DiscountCode: {
        type: 'object',
        properties: {
          code: { type: 'string', example: 'SAVE10-1A2B3C4D' },
          percent: { type: 'integer', example: 10 },
          unlockedByOrderNumber: { type: 'integer', example: 3 },
          createdAt: { type: 'string', format: 'date-time' },
          usedByOrderId: { type: 'string', nullable: true },
        },
      },
      DiscountStatus: {
        type: 'object',
        properties: {
          nthOrder: { type: 'integer' },
          discountPercent: { type: 'integer' },
          orderCount: { type: 'integer' },
          codesEarned: { type: 'integer' },
          codesGenerated: { type: 'integer' },
          canGenerate: { type: 'boolean' },
          ordersUntilNextCode: { type: 'integer' },
        },
      },
      Stats: {
        type: 'object',
        properties: {
          orderCount: { type: 'integer' },
          itemsPurchased: { type: 'integer' },
          revenueCents: { type: 'integer', description: 'Collected revenue, after discounts' },
          totalDiscountCents: { type: 'integer' },
          discountCodes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                percent: { type: 'integer' },
                status: { type: 'string', enum: ['used', 'available'] },
                usedByOrderId: { type: 'string', nullable: true },
                unlockedByOrderNumber: { type: 'integer' },
              },
            },
          },
        },
      },
    },
  },
  security: [{}, { adminKey: [] }],
};
