import { createApp } from './app';
import { buildContainer } from './container';

const container = buildContainer();
const app = createApp({ container, adminApiKey: process.env.ADMIN_API_KEY });
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  const { nthOrder, discountPercent } = container.config;
  console.log(`Store API listening on http://localhost:${port}`);
  console.log(`Discount rule: every ${nthOrder} orders unlock a ${discountPercent}% code`);
});
