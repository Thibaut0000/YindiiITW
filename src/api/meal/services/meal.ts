/**
 * meal service
 */

import { factories } from '@strapi/strapi';
import cron from 'node-cron';

export default factories.createCoreService('api::meal.meal', ({ strapi }) => ({
    async createRecurringStockEvents() {
        try {
            // i added available_to_purchase filter and populate store because we only want
            // to create stock events for meals that are actually available and belong to an active store
            const meals = await strapi.db.query('api::meal.meal').findMany({
                where: {
                    recurring_stock: {
                        $gt: 0
                    },
                    available_to_purchase: true, // i added this to skip disabled meals
                },
                populate: { store: true }, // i added this so we can check if the store is enabled
            });

            // i filter out meals whose store is disabled, couldn't do it in the where clause
            // because strapi db query doesn't support filtering on nested relations easily
            const activeMeals = meals.filter((meal) => meal.store && meal.store.enabled === true);

            // Create stock events only for meals with an active store
            for (const meal of activeMeals) {
                await strapi.entityService.create('api::stock-event.stock-event', {
                    data: {
                        meal: meal.id,
                        quantity: meal.recurring_stock,
                        type: 'INCREMENT',
                        event_source: 'store',
                        event_time: new Date(),
                        publishedAt: new Date()
                    }
                });
            }
        } catch (error) {
            console.error('Error creating recurring stock events:', error);
        }
    },

    async bootstrap() {
        // Schedule the job to run at midnight (00:00)
        cron.schedule('0 0 * * *', async () => {
            await this.createRecurringStockEvents();
        });
    }
}));
