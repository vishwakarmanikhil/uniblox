import { z } from 'zod';
import { ValidationError } from '../errors';

export const addItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(1000).default(1),
});

export const checkoutSchema = z.object({
  discountCode: z.string().trim().min(1).optional(),
});

export const userIdSchema = z.string().trim().min(1).max(64);

/** Parses input with a zod schema, turning failures into a 400 ValidationError. */
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const message = result.error.issues
      .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
      .join('; ');
    throw new ValidationError(message);
  }
  return result.data;
}
