import path from 'node:path';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { Container, buildContainer } from './container';
import { buildRoutes } from './http/routes';
import { errorHandler, notFoundHandler } from './http/middleware';
import { openApiSpec } from './http/openapi';

export interface AppOptions {
  container?: Container;
  adminApiKey?: string;
}

/** Builds the Express app without starting a server, so tests can use it directly. */
export function createApp({ container = buildContainer(), adminApiKey }: AppOptions = {}) {
  const app = express();
  app.use(express.json());
  // Small demo frontend (public/index.html). Same origin, so no CORS needed.
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api', buildRoutes(container, adminApiKey));

  // API docs: raw spec + interactive Swagger UI.
  app.get('/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'Uniblox Store API' }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
