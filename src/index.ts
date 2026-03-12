import type { Core } from '@strapi/strapi';
import { seedIfEmpty } from './seed';

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  // i had to wire up the bootstrap here because the services define cron jobs
  // but nobody was actually calling them, so the crons were never starting
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // seed the db with demo data on first boot (skips if data already exists)
    await seedIfEmpty(strapi);

    await strapi.service('api::meal.meal').bootstrap();
    await strapi.service('api::cart.cart').bootstrap();
    await strapi.service('api::order.order').bootstrap(); // i added this so the order timeout cron actually starts
  },
};
