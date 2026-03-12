/**
 * order service
 */

import { factories } from '@strapi/strapi';
import cron from 'node-cron';

export default factories.createCoreService('api::order.order', ({ strapi }) => ({
    // i created this method to replace the broken setTimeout in cart service
    // it finds all orders stuck in 'created' for more than 15 min and sets them to 'timeout'
    async timeoutExpiredOrders() {
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

        const expiredOrders = await strapi.db.query('api::order.order').findMany({
            where: {
                order_status: 'created',
                createdAt: { $lt: fifteenMinutesAgo.toISOString() },
            },
        });

        for (const order of expiredOrders) {
            await strapi.db.query('api::order.order').update({
                where: { id: order.id },
                data: { order_status: 'timeout' },
            });
        }
    },

    async bootstrap() {
        // runs every minute, same pattern as the cart cleanup cron
        cron.schedule('* * * * *', async () => {
            await this.timeoutExpiredOrders();
        });
    },
}));
