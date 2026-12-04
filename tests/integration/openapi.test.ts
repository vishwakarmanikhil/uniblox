import request from 'supertest';
import { createApp } from '../../src/app';
import { openApiSpec } from '../../src/http/openapi';

/**
 * Keeps the hand-written spec honest: every documented operation must exist as a
 * real route (i.e. not fall through to the "No route" 404 handler).
 */
describe('OpenAPI spec', () => {
  const app = createApp();
  const operations = Object.entries(openApiSpec.paths).flatMap(([path, ops]) =>
    Object.keys(ops).map((method) => [method.toUpperCase(), path] as const),
  );

  it.each(operations)('%s %s is served by the app', async (method, path) => {
    const url = '/api' + path.replace('{userId}', 'spec-user').replace('{productId}', 'p1');
    const res = await request(app)[method.toLowerCase() as 'get'](url).send({});
    expect(res.body?.error?.message ?? '').not.toMatch(/^No route/);
  });

  it('serves the spec and Swagger UI', async () => {
    expect((await request(app).get('/openapi.json')).body.openapi).toBe('3.0.3');
    const ui = await request(app).get('/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
  });
});
